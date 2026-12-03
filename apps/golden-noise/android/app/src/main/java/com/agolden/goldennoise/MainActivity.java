package com.agolden.goldennoise;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/* aGoldenNoise for Android: one WebView showing the svelte-app build (assets/index.html) and the Android side of its
 * calls. The names, arguments and answers: apps/golden-noise/svelte-app/docs/host-bridge.md.
 * Twin: apps/app-store/android/app/src/main/java/com/agolden/hub/MainActivity.java (aGoldenHub). The HUBA bridge, the
 * queue of calls into the page, the Back key and agBars are the same there; keep them in step by hand (no shared
 * Gradle module yet: see .claude/skills/create-agolden-app/references/sharing.md → Android).
 * Ported from the released aGoldenNoise (github.com/SirGoldenTaco/agoldennoise-public, android/…/MainActivity.java),
 * whose page called window.AndroidNative.* and got answers through window.__nativeCb. */
public class MainActivity extends Activity {
    private static final String OWN = "file:///android_asset/";

    private WebView web;
    private boolean ready;
    private volatile String pageUrl = "";
    private final ArrayList<String> waiting = new ArrayList<>();
    // cached, not fixed: saveBegin waits for the file picker and saveFlush can write for minutes, while saveCancel
    // must still get through at once
    private final ExecutorService bg = Executors.newCachedThreadPool();
    private SaveFile save;
    private Updates updates;
    private Vault vault;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        save = new SaveFile(this);
        updates = new Updates(this, this::js, this::toast);
        vault = new Vault(this);
        web = new WebView(this);
        web.setBackgroundColor(0xFF000000);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                      // the page's settings and history (localStorage)
        s.setAllowFileAccess(false);                       // the app's own assets still load (file:///android_asset/)
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);      // Listen plays as soon as it's pressed, as released
        web.addJavascriptInterface(new Danger(this, web), "AGDanger");      // Settings → Danger zone (reset / uninstall)
        web.addJavascriptInterface(new Bridge(), "HUBA");
        // the page says which theme is on (Dark, Light, AMOLED) and its background colour: the phone's bars match it
        web.addJavascriptInterface(new Object() {
            @JavascriptInterface public void theme(String t) { runOnUiThread(() -> agBars(t)); }
        }, "agAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (r.getUrl().toString().startsWith(OWN)) return false;
                openLink(r.getUrl().toString());
                return true;
            }
            @Override public void onPageStarted(WebView v, String url, Bitmap icon) {
                pageUrl = url == null ? "" : url;
            }
            @Override public void onPageFinished(WebView v, String url) {
                ready = true;
                for (String c : waiting) web.evaluateJavascript(c, null);
                waiting.clear();
            }
        });
        setContentView(web);
        web.loadUrl(OWN + "index.html");
        updates.register();
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == SaveFile.PICK) save.picked(res == RESULT_OK && data != null ? data.getData() : null);
    }

    @Override
    protected void onDestroy() {
        updates.unregister();
        save.pickerGone();
        bg.execute(save::cancel);          // the page is going away: a half-written file would never be finished
        bg.shutdown();
        super.onDestroy();
    }

    /** Runs code in the page; before it has loaded, once it has (answers to calls go at once). */
    private void js(String code) {
        runOnUiThread(() -> {
            if (ready || code.startsWith("window.hubDone(")) web.evaluateJavascript(code, null);
            else waiting.add(code);
        });
    }
    private void toast(String m) { runOnUiThread(() -> Toast.makeText(this, m, Toast.LENGTH_LONG).show()); }
    private void openLink(String url) {
        if (!url.startsWith("https://") && !url.startsWith("http://")) return;
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) { toast("Nothing on this phone can open that link."); }
    }

    /** window.HUBA: call(name, argsJson, id) answers later through window.hubDone(id, ok, json). */
    private class Bridge {
        @JavascriptInterface
        public void call(String name, String args, int id) {
            if (!pageUrl.startsWith(OWN)) return;          // only the app's own page (links open in the browser anyway)
            bg.execute(() -> {
                boolean ok = true;
                String out;
                try {
                    JSONObject r = handle(name, new JSONObject(args == null || args.isEmpty() ? "{}" : args));
                    out = r == null ? "{}" : r.toString();
                } catch (Throwable e) {          // an Error too: the page's call must always be answered
                    ok = false;
                    String m = e instanceof Exception ? e.getMessage() : null;
                    out = "{\"error\":" + JSONObject.quote(m == null ? "Something went wrong." : m) + "}";
                }
                js("window.hubDone(" + id + "," + ok + "," + JSONObject.quote(out) + ")");
            });
        }
    }

    /** One call. A failure is an exception whose message is the error code the page explains (host-bridge.md). */
    private JSONObject handle(String name, JSONObject a) throws Exception {
        switch (name) {
            case "info":
                return new JSONObject().put("version", BuildConfig.VERSION_NAME).put("platform", "android").put("canShow", false);
            case "saveBegin": return save.begin(a.optString("name", "aGoldenNoise"), a.optString("mime"));
            case "saveAppend": save.append(a.optString("b64")); return new JSONObject();
            case "saveFlush":
                save.flush(a.optLong("times", 0), pct -> js("window.saveProgress&&window.saveProgress(" + pct + ")"));
                return new JSONObject();
            case "saveEnd": return save.end();
            case "saveCancel": save.cancel(); return new JSONObject();
            // Settings → Claude: {key} keeps it encrypted ('' removes it), {} only asks whether there is one. The key
            // itself never goes back to the page.
            case "claudeKey": {
                JSONObject out = new JSONObject();
                if (a.has("key")) {
                    Object k = a.opt("key");
                    if (!(k instanceof String)) throw new Exception("write");
                    out.put("safe", vault.set(Net.CLAUDE_KEY, ((String) k).trim()));
                }
                return out.put("has", !vault.get(Net.CLAUDE_KEY).isEmpty());
            }
            // one Messages API request, sent from here with the kept key: {status, answer}
            case "claude": {
                JSONObject request = a.optJSONObject("request");
                if (request == null) throw new Exception("not-allowed");
                return Net.askClaude(vault.get(Net.CLAUDE_KEY), request);
            }
            case "updateCheck": return updates.check();
            case "updateInstall": return updates.install();
        }
        throw new Exception("Not found");
    }

    @Override
    public void onBackPressed() {
        // Back, the same in every aGolden app: close the inner screen that's open, otherwise go to the first tab,
        // otherwise leave the app (it keeps running in the background, like Home)
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("(function(){try{return !!(window.agBack&&window.agBack());}catch(e){return false;}})()", v -> {
            if (!"true".equals(v)) { try { moveTaskToBack(true); } catch (Exception e) { finish(); } }
        });
    }

    /** The phone's status and navigation bars take the page's background ("dark|rgb(20, 22, 26)"), with dark icons in Light. */
    private void agBars(String s) {
        try {
            String t = s == null ? "" : s.split("\\|")[0];
            int c = 0xFF000000;
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("(\\d+)\\D+(\\d+)\\D+(\\d+)").matcher(s == null ? "" : s);
            if (m.find()) c = 0xFF000000 | (Integer.parseInt(m.group(1)) << 16) | (Integer.parseInt(m.group(2)) << 8) | Integer.parseInt(m.group(3));
            else if ("light".equals(t)) c = 0xFFF3F4F6;
            android.view.Window w = getWindow();
            w.setStatusBarColor(c);
            w.setNavigationBarColor(c);
            if (web != null) web.setBackgroundColor(c);
            android.view.View d = w.getDecorView();
            int f = d.getSystemUiVisibility(), lightBits = android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            d.setSystemUiVisibility("light".equals(t) ? (f | lightBits) : (f & ~lightBits));
        } catch (Exception ignored) {}
    }
}
