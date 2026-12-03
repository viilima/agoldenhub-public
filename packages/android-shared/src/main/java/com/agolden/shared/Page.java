package com.agolden.shared;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.concurrent.ExecutorService;
import java.util.function.Consumer;
import java.util.function.Predicate;

/* The page side every aGolden Android app has around its WebView: the queue of code run in the page, the HUBA bridge
 * (call(name, argsJson, id) answered through window.hubDone(id, ok, json)), agAndroid.theme (the phone's bars take the
 * page's colours), the Back key, links opened in the browser, toasts. Each app makes one in onCreate:
 *   page = new Page(this, web);
 *   web.addJavascriptInterface(page.huba(bg, Page.Callers.ASSETS_ELSE_IGNORE, this::handle), "HUBA");
 *   web.addJavascriptInterface(page.themeBridge(), "agAndroid");
 *   web.setWebViewClient(page.client(Page.FILES, page::openLink));
 * Where the apps differ (who may call, which links stay inside) is a parameter, so each keeps its released behaviour. */
public final class Page {
    /** The app's own page: the APK's assets (the svelte-app build). */
    public static final String ASSETS = "file:///android_asset/";
    /** Links that stay in the WebView: any file: address (aGoldenHub, aGoldenTimer). */
    public static final Predicate<Uri> FILES = u -> "file".equals(u.getScheme());
    /** Links that stay in the WebView: only the app's own assets (aGoldenNoise). */
    public static final Predicate<Uri> OWN_ASSETS = u -> u.toString().startsWith(ASSETS);

    /** Links that stay in the WebView: only the app's own assets, parsed (Danger.isOwnUrl) as well as by prefix (aGoldenHub). */
    public static final Predicate<Uri> OWN_ASSETS_PARSED = u -> Danger.isOwnUrl(u.toString()) && u.toString().startsWith(ASSETS);

    /** Which pages may use HUBA. The address checked is the WebView's main page (set in onPageStarted, before any of its
     *  scripts run), read when the call arrives: a hash change keeps it; a frame inside the page has no address of its
     *  own, so no app page may put another site in a frame. */
    public enum Callers {
        /** only an address under ASSETS; calls from anything else are dropped without an answer (aGoldenNoise) */
        ASSETS_ELSE_IGNORE,
        /** only ASSETS or no address yet; anything else is answered "Only the app's own page can do this.". Calls after
         *  the executor is shut down (the screen is closing) are dropped (aGoldenTimer) */
        ASSETS_ELSE_REFUSE,
        /** only an address under ASSETS that Danger.isOwnUrl also accepts (no address yet is refused); calls from
         *  anything else are dropped without an answer and logged (aGoldenHub) */
        OWN_ASSETS_ELSE_DROP;

        /** Whether a call made while the main page is at `url` ("" before the first page) is handled. */
        public boolean admits(String url) {
            switch (this) {
                case ASSETS_ELSE_IGNORE: return url.startsWith(ASSETS);
                case ASSETS_ELSE_REFUSE: return url.isEmpty() || url.startsWith(ASSETS);
                default: return Danger.isOwnUrl(url) && url.startsWith(ASSETS);
            }
        }
    }

    /** One HUBA call. A failure is an exception whose message goes to the page as {error}. */
    public interface Calls { JSONObject handle(String name, JSONObject args) throws Exception; }

    private final Activity a;
    private final WebView web;
    private final boolean quietWhenGone;
    private final ArrayList<String> waiting = new ArrayList<>();
    private boolean ready;
    private volatile String url = "";
    private volatile Consumer<String> log = line -> { };

    public Page(Activity a, WebView web) { this(a, web, false); }

    /** quietWhenGone: once the activity is destroyed, code for the page is dropped instead of run or queued (aGoldenTimer). */
    public Page(Activity a, WebView web, boolean quietWhenGone) {
        this.a = a;
        this.web = web;
        this.quietWhenGone = quietWhenGone;
    }

    /** Runs code in the page on the UI thread; until the page has loaded it waits (an answer to a call never does). */
    public void js(String code) {
        a.runOnUiThread(() -> {
            if (quietWhenGone && a.isDestroyed()) return;
            if (ready || code.startsWith("window.hubDone(")) web.evaluateJavascript(code, null);
            else waiting.add(code);
        });
    }

    /** Where huba() reports refused calls and calls that failed with an Error (not an Exception); nowhere by default. */
    public void logTo(Consumer<String> l) { log = l; }

    /** The address the WebView started loading last ("" before the first). */
    public String url() { return url; }

    public void toast(String m) { a.runOnUiThread(() -> Toast.makeText(a, m, Toast.LENGTH_LONG).show()); }

    /** Opens a link in the phone's browser (or whatever app takes it). */
    public void openLink(String link) {
        try { a.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(link))); } catch (Exception e) { toast("Nothing on this phone can open that link."); }
    }

    /** Keeps addresses for which `stays` is true in the WebView and hands any other to `open`; records the address;
     *  runs what js() queued once the page has loaded. */
    public WebViewClient client(Predicate<Uri> stays, Consumer<String> open) {
        return new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (stays.test(r.getUrl())) return false;
                open.accept(r.getUrl().toString());
                return true;
            }
            @Override public void onPageStarted(WebView v, String u, Bitmap icon) {
                url = u == null ? "" : u;
            }
            @Override public void onPageFinished(WebView v, String u) {
                ready = true;
                for (String c : waiting) web.evaluateJavascript(c, null);
                waiting.clear();
            }
        };
    }

    /** window.HUBA: call(name, argsJson, id) runs on `bg` and answers later through window.hubDone(id, ok, json). */
    public Object huba(ExecutorService bg, Callers who, Calls calls) {
        return new Object() {
            @JavascriptInterface
            public void call(String name, String args, int id) {
                // read now, on the bridge thread: the page that made the call, not one loaded later
                final String from = url;
                final boolean own = who.admits(from);
                if (!own && who == Callers.ASSETS_ELSE_IGNORE) return;
                if (!own && who == Callers.OWN_ASSETS_ELSE_DROP) { log.accept("HUBA call from another page refused: " + from); return; }
                if (who == Callers.ASSETS_ELSE_REFUSE && bg.isShutdown()) return;     // nobody is waiting for the answer
                bg.execute(() -> {
                    boolean ok = true;
                    String out;
                    try {
                        if (!own) throw new Exception("Only the app's own page can do this.");
                        JSONObject r = calls.handle(name, new JSONObject(args == null || args.isEmpty() ? "{}" : args));
                        out = r == null ? "{}" : r.toString();
                    } catch (Throwable e) {          // an Error too: the page's call must always be answered
                        ok = false;
                        String m = e instanceof Exception ? e.getMessage() : null;
                        if (!(e instanceof Exception)) log.accept("call " + name + " failed: " + e);
                        out = "{\"error\":" + JSONObject.quote(m == null ? "Something went wrong." : m) + "}";
                    }
                    js("window.hubDone(" + id + "," + ok + "," + JSONObject.quote(out) + ")");
                });
            }
        };
    }

    /** window.agAndroid: the page says which theme is on (Dark, Light, AMOLED) and its background colour. */
    public Object themeBridge() {
        return new Object() {
            @JavascriptInterface public void theme(String t) { a.runOnUiThread(() -> bars(t)); }
        };
    }

    /** The phone's status and navigation bars take the page's background ("dark|rgb(20, 22, 26)"), with dark icons in Light. */
    @SuppressWarnings("deprecation")
    public void bars(String s) {
        try {
            String t = s == null ? "" : s.split("\\|")[0];
            int c = 0xFF000000;
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("(\\d+)\\D+(\\d+)\\D+(\\d+)").matcher(s == null ? "" : s);
            if (m.find()) c = 0xFF000000 | (Integer.parseInt(m.group(1)) << 16) | (Integer.parseInt(m.group(2)) << 8) | Integer.parseInt(m.group(3));
            else if ("light".equals(t)) c = 0xFFF3F4F6;
            android.view.Window w = a.getWindow();
            w.setStatusBarColor(c);
            w.setNavigationBarColor(c);
            web.setBackgroundColor(c);
            android.view.View d = w.getDecorView();
            int f = d.getSystemUiVisibility(), lightBits = android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            d.setSystemUiVisibility("light".equals(t) ? (f | lightBits) : (f & ~lightBits));
        } catch (Exception ignored) {}
    }

    /** Back, the same in every aGolden app: close the inner screen that's open, otherwise go to the first tab, otherwise
     *  leave the app (it keeps running in the background, like Home). */
    public void back() {
        web.evaluateJavascript("(function(){try{return !!(window.agBack&&window.agBack());}catch(e){return false;}})()", v -> {
            if (!"true".equals(v)) { try { a.moveTaskToBack(true); } catch (Exception e) { a.finish(); } }
        });
    }
}
