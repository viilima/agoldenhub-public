package com.agolden.hub;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

/* Shared file: kept the same in every Android app that uses it (copied out from the kit, only the package line differs).
 * Settings → Danger zone (kit danger.html): "Reset the app" and "Uninstall". The page asks for 3 presses; this file then
 * asks once more in Android's own pop-up, so nothing on a page can do it by itself. Only the app's own pages can ask
 * (a web page shown inside the app can't).
 *   web.addJavascriptInterface(new Danger(activity, web), "AGDanger"); */
public final class Danger {
    private final Activity a;
    private final WebView web;
    private volatile String url = "";

    public Danger(Activity a, WebView web) { this.a = a; this.web = web; }

    /** The app's own page: its files, its local address, or (for apps showing a site) the page script it adds there. */
    private boolean ownPage() {
        final java.util.concurrent.CountDownLatch got = new java.util.concurrent.CountDownLatch(1);
        a.runOnUiThread(() -> { try { String u = web.getUrl(); url = u == null ? "" : u; } catch (Exception ignored) { } got.countDown(); });
        try { if (!got.await(2, java.util.concurrent.TimeUnit.SECONDS)) return false; } catch (InterruptedException e) { return false; }
        String u = url;
        return isOwnUrl(u);
    }
    /** The app's own address, compared part by part (a prefix would let "http://localhost.example" through): its asset
     *  files, the asset loader's host, this phone's own local server (development), or OWN_SITE. No address (nothing
     *  loaded yet) isn't a page of its own. */
    static boolean isOwnUrl(String u) {
        if (u == null || u.isEmpty()) return false;
        if (OWN_SITE != null && u.matches(OWN_SITE)) return true;
        java.net.URI p;
        try { p = new java.net.URI(u).normalize(); } catch (Exception e) { return false; }
        String scheme = p.getScheme() == null ? "" : p.getScheme().toLowerCase(java.util.Locale.ROOT);
        String host = p.getHost() == null ? "" : p.getHost().toLowerCase(java.util.Locale.ROOT);
        String path = p.getPath() == null ? "" : p.getPath();
        if (path.contains("..")) return false;
        if ("file".equals(scheme)) return host.isEmpty() && path.startsWith("/android_asset/");
        if ("https".equals(scheme)) return "appassets.androidplatform.net".equals(host) && p.getPort() == -1;
        if ("http".equals(scheme)) return "127.0.0.1".equals(host) || "localhost".equals(host);
        return false;
    }
    /** Apps that show a site (with their own settings drawn on top of it) set the address it may come from. */
    public static volatile String OWN_SITE = null;

    @JavascriptInterface public String info() {
        try { return new JSONObject().put("android", true).put("can", new JSONObject().put("reset", true).put("uninstall", true).put("uninstallAll", false)).toString(); }
        catch (Exception e) { return "{}"; }
    }

    @JavascriptInterface public String run(String what) {
        if (!"reset".equals(what) && !"uninstall".equals(what)) return "{\"ok\":false}";
        if (!ownPage()) return "{\"ok\":false,\"note\":\"Only the app's own Settings can do this.\"}";
        final String name = a.getApplicationInfo().loadLabel(a.getPackageManager()).toString();
        a.runOnUiThread(() -> {
            boolean reset = "reset".equals(what);
            String q = reset ? "Reset " + name + "?" : "Uninstall " + name + "?";
            String d = reset
                ? "Every setting goes back to how it was on the first start, and what " + name + " keeps (sign-ins, lists, history) is deleted. Files you saved (in Documents or the folder you picked) stay.\n\n" + name + " closes; open it again to start fresh."
                : "Android asks once more, then removes " + name + " and what it keeps. Files you saved (in Documents or the folder you picked) stay.";
            new AlertDialog.Builder(a)
                .setTitle(q).setMessage(d)
                .setNegativeButton("No", null)
                .setPositiveButton(reset ? "Yes, reset it" : "Yes, uninstall it", (dlg, w) -> {
                    if (reset) {
                        try { ((ActivityManager) a.getSystemService(Context.ACTIVITY_SERVICE)).clearApplicationUserData(); } catch (Exception ignored) { }
                    } else {
                        try {
                            Intent i = new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + a.getPackageName()));
                            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            a.startActivity(i);
                        } catch (Exception e) {
                            try { a.startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + a.getPackageName()))); } catch (Exception ignored) { }
                        }
                    }
                })
                .show().getButton(AlertDialog.BUTTON_NEGATIVE).requestFocus();      // No is the one picked first (TV remote, keyboard)
        });
        return "{\"ok\":true}";
    }
}
