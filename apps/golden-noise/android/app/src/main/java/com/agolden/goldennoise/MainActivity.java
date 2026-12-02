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

import com.agolden.kit.Danger;
import com.agolden.kit.Net;
import com.agolden.kit.Page;
import com.agolden.kit.Updates;
import com.agolden.kit.Vault;

import org.json.JSONObject;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/* aGoldenNoise for Android: one WebView showing the svelte-app build (assets/index.html) and the Android side of its
 * calls. The names, arguments and answers: apps/golden-noise/svelte-app/docs/host-bridge.md.
 * The queue of calls into the page, the answer line, the Back key and the bar colours are the kit's Page; Danger,
 * Updates, Vault and Net are the kit's too (packages/android-kit/README.md). The HUBA bridge is this app's.
 * Ported from the released aGoldenNoise (github.com/SirGoldenTaco/agoldennoise-public, android/…/MainActivity.java),
 * whose page called window.AndroidNative.* and got answers through window.__nativeCb. */
public class MainActivity extends Activity {
    private static final String OWN = "file:///android_asset/";

    private WebView web;
    private volatile String pageUrl = "";
    private Page page;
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
        updates = new Updates(this, this::js, this::toast, "SirGoldenTaco/agoldennoise-public", "aGoldenNoise",
            BuildConfig.VERSION_NAME, BuildConfig.UPDATE_TOKEN);
        vault = new Vault(this);
        web = new WebView(this);
        page = new Page(this, web);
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
        web.addJavascriptInterface(page.theme(), "agAndroid");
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
                page.loaded();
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
    private void js(String code) { page.js(code); }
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
                } catch (Exception e) {
                    ok = false;
                    out = Page.error(e);
                }
                js(Page.done(id, ok, out));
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
                save.flush(a.optLong("times", 1), pct -> js("window.saveProgress&&window.saveProgress(" + pct + ")"));
                return new JSONObject();
            case "saveEnd": return save.end();
            case "saveCancel": save.cancel(); return new JSONObject();
            case "httpPost": return Net.postToClaude(a.optString("url"), a.optJSONObject("headers"), a.optString("body"));
            case "vaultGet": return new JSONObject().put("value", vault.get(a.optString("key")));
            case "vaultSet": return new JSONObject().put("safe", vault.set(a.optString("key"), a.optString("value")));
            case "updateCheck": return updates.check();
            case "updateInstall": return updates.install();
        }
        throw new Exception("Not found");
    }

    @Override
    public void onBackPressed() {
        // Back, the same in every aGolden app: close the inner screen that's open, otherwise go to the first tab,
        // otherwise leave the app (it keeps running in the background, like Home)
        if (page == null) { super.onBackPressed(); return; }
        page.back();
    }

}
