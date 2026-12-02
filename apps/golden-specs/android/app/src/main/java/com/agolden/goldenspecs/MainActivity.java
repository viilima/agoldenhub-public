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

import com.agolden.kit.Danger;
import com.agolden.kit.Net;
import com.agolden.kit.Page;
import com.agolden.kit.Updates;
import com.agolden.kit.Vault;

import org.json.JSONObject;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/* aGoldenSpecs for Android: one WebView showing the svelte-app build (assets/index.html) and the Android side of its
 * calls. The names, arguments and answers: apps/golden-specs/svelte-app/docs/host-bridge.md; how each is done here:
 * apps/golden-specs/android/docs/architecture.md.
 * Structure from aGoldenNoise's MainActivity.java. The queue of calls into the page, the answer line, the Back key and
 * the bar colours are the kit's Page; Danger, Updates, Vault and Net are the kit's too (packages/android-kit/README.md).
 * The HUBA bridge is this app's (it answers even an Error from a collector).
 * The calls are ported from the released aGoldenSpecs's MainActivity.java (github.com/SirGoldenTaco/agoldenspecs-public,
 * android/…/MainActivity.java), whose page called window.AndroidNative.* (scan, saveFile, openUri, shareUri, checkUpdate,
 * installUpdate) and window.AGSaveDir / window.agVault, and got answers through window.__nativeCb. */
public class MainActivity extends Activity {
    private static final String OWN = "file:///android_asset/";

    private WebView web;
    private volatile String pageUrl = "";
    private Page page;
    // cached, not fixed: scan can take seconds (the root prompt up to 8) and saveDirPick waits for the user, while the
    // page's other calls must still get through
    private final ExecutorService bg = Executors.newCachedThreadPool();
    private Updates updates;
    private Vault vault;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        updates = new Updates(this, this::js, this::toast, "SirGoldenTaco/agoldenspecs-public", "aGoldenSpecs",
            BuildConfig.VERSION_NAME, BuildConfig.UPDATE_TOKEN);
        vault = new Vault(this);
        web = new WebView(this);
        page = new Page(this, web);
        web.setBackgroundColor(0xFF000000);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                      // the page's settings and saved reports list (localStorage)
        s.setAllowFileAccess(false);                       // the app's own assets still load (file:///android_asset/)
        s.setAllowContentAccess(false);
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
                } catch (Throwable e) {          // Throwable: an Error deep in a collector must still answer the page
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
        if (page == null) { super.onBackPressed(); return; }
        page.back();
    }

}
