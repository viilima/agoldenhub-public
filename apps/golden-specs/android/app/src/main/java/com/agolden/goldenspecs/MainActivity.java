package com.agolden.goldenspecs;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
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

/* aGoldenSpecs for Android: one WebView showing the svelte-app build (assets/index.html) and the Android side of its
 * calls. The names, arguments and answers: apps/golden-specs/svelte-app/docs/host-bridge.md; how each is done here:
 * apps/golden-specs/android/docs/architecture.md.
 * Structure copied from aGoldenNoise's MainActivity.java (apps/golden-noise/android/app/src/main/java/com/agolden/
 * goldennoise/MainActivity.java; cross-app copy, recorded debt): the HUBA bridge, the queue of calls into the page, the
 * Back key and agBars are the same there and in aGoldenHub's; keep them in step by hand.
 * The calls are ported from the released aGoldenSpecs's MainActivity.java (github.com/SirGoldenTaco/agoldenspecs-public,
 * android/…/MainActivity.java), whose page called window.AndroidNative.* (scan, saveFile, openUri, shareUri, checkUpdate,
 * installUpdate) and window.AGSaveDir / window.agVault, and got answers through window.__nativeCb. */
public class MainActivity extends Activity {
    private static final String OWN = "file:///android_asset/";

    private WebView web;
    private boolean ready;
    private volatile String pageUrl = "";
    private final ArrayList<String> waiting = new ArrayList<>();
    // cached, not fixed: scan can take seconds (the root prompt up to 8) and saveDirPick waits for the user, while the
    // page's other calls must still get through
    private final ExecutorService bg = Executors.newCachedThreadPool();
    private Updates updates;
    private Vault vault;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        updates = new Updates(this, this::js, this::toast);
        vault = new Vault(this);
        web = new WebView(this);
        web.setBackgroundColor(0xFF000000);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                      // the page's settings and saved reports list (localStorage)
        s.setAllowFileAccess(false);                       // the app's own assets still load (file:///android_asset/)
        s.setAllowContentAccess(false);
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
        // TV remotes move focus through the page
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        setContentView(web);
        web.loadUrl(OWN + "index.html");
        updates.register();
        SaveDir.moveHomeOnce(this);          // once: files the released app saved in its older folders
    }

    @Override
    protected void onDestroy() {
        updates.unregister();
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
                } catch (Throwable e) {          // Throwable: an Error deep in a collector must still answer the page
                    ok = false;
                    out = "{\"error\":" + JSONObject.quote(e.getMessage() == null ? "Something went wrong." : e.getMessage()) + "}";
                }
                js("window.hubDone(" + id + "," + ok + "," + JSONObject.quote(out) + ")");
            });
        }
    }

    /** One call. A failure is an exception whose message is the error code the page explains (host-bridge.md). */
    private JSONObject handle(String name, JSONObject a) throws Exception {
        switch (name) {
            case "info":
                return new JSONObject().put("version", BuildConfig.VERSION_NAME).put("platform", "android")
                    .put("canShow", false).put("canShare", true);
            case "scan": return Specs.collect(this);
            case "saveFile": {
                byte[] data;
                try { data = Base64.decode(a.optString("b64"), Base64.DEFAULT); } catch (IllegalArgumentException e) { throw new Exception("write"); }
                return SaveDir.save(this, a.optString("name"), a.optString("mime"), data);
            }
            case "openFile": view(a.optString("uri"), a.optString("mime"), false); return new JSONObject();
            case "shareFile": view(a.optString("uri"), a.optString("mime"), true); return new JSONObject();
            case "saveDirGet": return SaveDir.state(this);
            case "saveDirPick": return SaveDir.pick(this, false);
            case "saveDirReset": return SaveDir.pick(this, true);
            case "httpPost": return Net.postToClaude(a.optString("url"), a.optJSONObject("headers"), a.optString("body"));
            case "vaultGet": return new JSONObject().put("value", vault.get(a.optString("key")));
            case "vaultSet": return new JSONObject().put("safe", vault.set(a.optString("key"), a.optString("value")));
            case "updateCheck": return updates.check();
            case "updateInstall": return updates.install();
        }
        throw new Exception("Not found");
    }

    /** openFile (the system's "Open with") / shareFile (the share sheet) for a file saveFile wrote. "not-allowed" for
     *  anything outside the save folder. */
    private void view(String uri, String mime, boolean share) throws Exception {
        Uri u = uri == null || uri.isEmpty() ? null : Uri.parse(uri);
        if (!SaveDir.owns(this, u)) throw new Exception("not-allowed");
        String type = mime == null || mime.isEmpty() ? getContentResolver().getType(u) : mime;
        Intent i;
        if (share) {
            i = new Intent(Intent.ACTION_SEND).setType(type == null ? "*/*" : type).putExtra(Intent.EXTRA_STREAM, u);
        } else {
            i = new Intent(Intent.ACTION_VIEW).setDataAndType(u, type);
        }
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        final Intent chooser = Intent.createChooser(i, share ? "Share" : "Open with");
        runOnUiThread(() -> {
            try { startActivity(chooser); } catch (Exception e) { toast("Nothing on this phone can open that file."); }
        });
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
