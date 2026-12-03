package com.agolden.goldennoise;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;

import com.agolden.shared.Danger;
import com.agolden.shared.Page;

import org.json.JSONObject;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/* aGoldenNoise for Android: one WebView showing the svelte-app build (assets/index.html) and the Android side of its
 * calls. The names, arguments and answers: apps/golden-noise/svelte-app/docs/host-bridge.md.
 * The HUBA bridge, the queue of calls into the page, the Back key and the bars' colours come from
 * packages/android-shared (Page), as in every aGolden Android app.
 * Ported from the released aGoldenNoise (github.com/SirGoldenTaco/agoldennoise-public, android/…/MainActivity.java),
 * whose page called window.AndroidNative.* and got answers through window.__nativeCb. */
public class MainActivity extends Activity {
    private WebView web;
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
        web = new WebView(this);
        page = new Page(this, web);
        save = new SaveFile(this);
        updates = new Updates(this, page::js, page::toast);
        vault = new Vault(this);
        web.setBackgroundColor(0xFF000000);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                      // the page's settings and history (localStorage)
        s.setAllowFileAccess(false);                       // the app's own assets still load (file:///android_asset/)
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);      // Listen plays as soon as it's pressed, as released
        web.addJavascriptInterface(new Danger(this, web), "AGDanger");      // Settings → Danger zone (reset / uninstall)
        // window.HUBA: only the app's own page (links open in the browser anyway); others get no answer
        web.addJavascriptInterface(page.huba(bg, Page.Callers.ASSETS_ELSE_IGNORE, this::handle), "HUBA");
        // the page says which theme is on (Dark, Light, AMOLED) and its background colour: the phone's bars match it
        web.addJavascriptInterface(page.themeBridge(), "agAndroid");
        web.setWebViewClient(page.client(Page.OWN_ASSETS, this::openLink));
        setContentView(web);
        web.loadUrl(Page.ASSETS + "index.html");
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

    /** Only http(s) links leave the app, to the browser. */
    private void openLink(String url) {
        if (!url.startsWith("https://") && !url.startsWith("http://")) return;
        page.openLink(url);
    }

    /** One call. A failure is an exception whose message is the error code the page explains (host-bridge.md). */
    private JSONObject handle(String name, JSONObject a) throws Exception {
        switch (name) {
            case "info":
                return new JSONObject().put("version", BuildConfig.VERSION_NAME).put("platform", "android").put("canShow", false);
            case "saveBegin": return save.begin(a.optString("name", "aGoldenNoise"), a.optString("mime"));
            case "saveAppend": save.append(a.optString("b64")); return new JSONObject();
            case "saveFlush":
                save.flush(a.optLong("times", 0), pct -> page.js("window.saveProgress&&window.saveProgress(" + pct + ")"));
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
        if (page == null) { super.onBackPressed(); return; }
        page.back();          // Back, the same in every aGolden app (packages/android-shared Page.back)
    }
}
