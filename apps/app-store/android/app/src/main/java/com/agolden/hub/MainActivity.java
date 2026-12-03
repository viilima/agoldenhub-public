package com.agolden.hub;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** The screen (assets/index.html, shared with the Windows app) plus the Android side of its buttons. */
public class MainActivity extends Activity {
    private WebView web;
    private boolean ready;
    private final ArrayList<String> waiting = new ArrayList<>();
    private final ExecutorService bg = Executors.newFixedThreadPool(3);
    private BroadcastReceiver installReceiver;
    private String installAction;
    /** where the app's own page lives: only a page from there may use HUBA */
    private static final String OWN = "file:///android_asset/";
    /** the page shown now (set when it starts loading, before any of its scripts run) */
    private volatile String pageUrl = "";

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Hub.prefs(this);                                   // sets the update log's file before the first line
        web = new WebView(this);
        web.setBackgroundColor(0xFF000000);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);       // the app's own assets still load (file:///android_asset/)
        web.getSettings().setAllowContentAccess(false);
        web.addJavascriptInterface(new Danger(this, web), "AGDanger");      // Settings → Danger zone (reset / uninstall)
        web.addJavascriptInterface(new Bridge(), "HUBA");
        // the page says which theme is on (Dark, Light, AMOLED) and its background colour: the phone's bars match it
        web.addJavascriptInterface(new Object() {
            @android.webkit.JavascriptInterface public void theme(String s) { runOnUiThread(() -> agBars(s)); }
        }, "agAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (Danger.isOwnUrl(r.getUrl().toString()) && r.getUrl().toString().startsWith(OWN)) return false;
                openLink(r.getUrl().toString());
                return true;
            }
            @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap icon) {
                pageUrl = url == null ? "" : url;
            }
            @Override public void onPageFinished(WebView v, String url) {
                ready = true;
                for (String c : waiting) web.evaluateJavascript(c, null);
                waiting.clear();
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        registerInstallReceiver();
        if (Hub.prefs(this).getBoolean("notify", false) || Hub.prefs(this).getBoolean("auto", false)) CheckReceiver.arm(this);
    }

    @Override
    protected void onResume() {
        super.onResume();
        js("window.hubRefresh&&window.hubRefresh()");      // versions may have changed while you were in another app
    }

    @Override
    protected void onDestroy() {
        if (installReceiver != null) { try { unregisterReceiver(installReceiver); } catch (Exception ignored) { } }
        bg.shutdown();
        super.onDestroy();
    }

    private void js(String code) {
        runOnUiThread(() -> {
            if (ready || code.startsWith("window.hubDone(")) web.evaluateJavascript(code, null);
            else waiting.add(code);
        });
    }
    private void toast(String m) { runOnUiThread(() -> Toast.makeText(this, m, Toast.LENGTH_LONG).show()); }
    private void openLink(String url) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) { toast("Nothing on this phone can open that link."); }
    }

    private class Bridge {
        @JavascriptInterface
        public void call(String name, String args, int id) {
            // only the app's own page (a link it opens goes to the browser anyway): nothing else may install or uninstall
            if (!(Danger.isOwnUrl(pageUrl) && pageUrl.startsWith(OWN))) { Hub.log("HUBA call from another page refused: " + pageUrl); return; }
            bg.execute(() -> {
                boolean ok = true;
                String out;
                try {
                    JSONObject r = handle(name == null ? "" : name, new JSONObject(args == null || args.isEmpty() ? "{}" : args));
                    out = r == null ? "{}" : r.toString();
                } catch (Throwable e) {          // an Error too: the page's call must always be answered
                    ok = false;
                    String m = e instanceof Exception ? e.getMessage() : null;
                    if (!(e instanceof Exception)) Hub.log("call " + name + " failed: " + e);
                    out = "{\"error\":" + JSONObject.quote(m == null ? "Something went wrong." : m) + "}";
                }
                js("window.hubDone(" + id + "," + ok + "," + JSONObject.quote(out) + ")");
            });
        }
    }

    private JSONObject handle(String name, JSONObject a) throws Exception {
        switch (name) {
            case "status": {
                JSONObject s = Hub.status(this, a.optBoolean("fresh"));
                CheckReceiver.tell(this);          // also clears the notification once everything is up to date
                return s;
            }
            case "settings":
                if (a.has("notify")) {
                    Hub.prefs(this).edit().putBoolean("notify", a.optBoolean("notify")).apply();
                    if (a.optBoolean("notify")) {                // turned on: ask for the notification permission now, and start the checks
                        CheckReceiver.arm(this);
                        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                            runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 7));
                    }
                }
                if (a.has("auto")) Hub.prefs(this).edit().putBoolean("auto", a.optBoolean("auto")).apply();
                if (a.has("root")) {
                    boolean on = a.optBoolean("root");
                    if (on && !Hub.su("id").contains("uid=0")) throw new Exception("Root access was refused. Allow aGoldenHub in APatch, then turn this on again.");
                    Hub.prefs(this).edit().putBoolean("root", on).apply();
                    if (!on) Hub.prefs(this).edit().putBoolean("auto", false).apply();
                }
                return new JSONObject();
            case "log":                            // an error the page couldn't show (src/lib/report.ts): to the update log
                Hub.log("page error: " + a.optString("text"));
                return new JSONObject();
            case "updateLog":                      // Settings → Update log: show, clear, or "Update all"'s summary
                return Hub.updateLog(a);
            case "link": {                         // web links only (http / https), parsed, not by prefix
                final String u = a.optString("url");
                String sc = Uri.parse(u).getScheme();
                if (("https".equalsIgnoreCase(sc) || "http".equalsIgnoreCase(sc)) && Uri.parse(u).getHost() != null) runOnUiThread(() -> openLink(u));
                else throw new Exception("That isn't a web link.");
                return new JSONObject();
            }
            case "open": {
                String[] app = Hub.find(this, a.optString("key"));
                if (app == null) throw new Exception("Unknown app.");
                if ("hub".equals(app[0])) return new JSONObject();
                Intent i = getPackageManager().getLaunchIntentForPackage(app[5]);
                if (i == null) throw new Exception(app[1] + " isn't installed on this phone.");
                runOnUiThread(() -> startActivity(i));
                return new JSONObject();
            }
            case "uninstall": {
                String[] app = Hub.find(this, a.optString("key"));
                if (app == null || "hub".equals(app[0])) throw new Exception("That can't be uninstalled from here.");
                final String pkg = app[5], appName = app[1];
                if (getPackageManager().getLaunchIntentForPackage(pkg) == null) {
                    try { getPackageManager().getPackageInfo(pkg, 0); } catch (Exception e) { throw new Exception(appName + " isn't installed on this phone."); }
                }
                if (Hub.prefs(this).getBoolean("root", false)) {
                    // root: asked here, then removed without Android's own screen. "Keep its data" = pm uninstall -k
                    final int[] pick = {-1};
                    final java.util.concurrent.CountDownLatch done = new java.util.concurrent.CountDownLatch(1);
                    runOnUiThread(() -> {
                        android.app.AlertDialog d = new android.app.AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                                .setTitle("Uninstall " + appName + "?")
                                .setMessage("It's removed from this phone. You can install it again from aGoldenHub any time.")
                                .setPositiveButton("Uninstall", (x, y) -> pick[0] = 0)
                                .setNeutralButton("Uninstall, keep its data", (x, y) -> pick[0] = 1)
                                .setNegativeButton("Cancel", (x, y) -> pick[0] = -1)
                                .setOnDismissListener(x -> done.countDown()).create();
                        d.show();
                    });
                    done.await();
                    if (pick[0] < 0) return new JSONObject().put("cancelled", true);
                    String out = Hub.su("pm uninstall " + (pick[0] == 1 ? "-k " : "") + "--user 0 " + pkg + " 2>&1").trim();
                    if (!out.toLowerCase().contains("success")) throw new Exception("Android didn't uninstall it: " + (out.isEmpty() ? "no answer" : out));
                    return new JSONObject().put("note", appName + " is uninstalled" + (pick[0] == 1 ? " (its data is kept for a reinstall)." : "."));
                }
                // no root: Android's own uninstall screen asks
                Intent i = new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + pkg));
                runOnUiThread(() -> { try { startActivity(i); } catch (Exception e) { toast("Android's uninstall screen didn't open."); } });
                return new JSONObject().put("asked", true);
            }
            case "changes": {         // ✨ What's new: the commit messages between two versions
                String repo = a.optString("repo"), from = a.optString("from").replaceAll("[^\\w.]", ""), to = a.optString("to").replaceAll("[^\\w.]", "");
                boolean known = false;          // only the repos of the apps in the list (the token can see them)
                for (String[] ap : Hub.apps(this)) if (ap[4].equals(repo)) known = true;
                if (!known || from.isEmpty() || to.isEmpty()) throw new Exception("Unknown app.");
                java.net.HttpURLConnection h = (java.net.HttpURLConnection) new java.net.URL("https://api.github.com/repos/" + Hub.OWNER + "/" + repo + "/compare/v" + from + "...v" + to).openConnection();
                h.setInstanceFollowRedirects(false);
                if (!BuildConfig.UPDATE_TOKEN.isEmpty()) h.setRequestProperty("Authorization", "Bearer " + BuildConfig.UPDATE_TOKEN); h.setRequestProperty("Accept", "application/vnd.github+json");
                h.setConnectTimeout(15000); h.setReadTimeout(20000);
                if (h.getResponseCode() != 200) throw new Exception(Hub.failMessage(h, h.getResponseCode()));
                org.json.JSONArray cs = new JSONObject(Hub.readAll(h.getInputStream())).optJSONArray("commits"), out = new org.json.JSONArray();
                for (int i = 0; cs != null && i < cs.length(); i++) {
                    String m = cs.getJSONObject(i).getJSONObject("commit").optString("message");
                    int c = m.indexOf("\n\nCo-Authored-By"); if (c > 0) m = m.substring(0, c);
                    if (!m.trim().isEmpty() && !m.startsWith("Merge ")) out.put(m.trim());
                }
                while (out.length() > 80) out.remove(0);
                return new JSONObject().put("commits", out);
            }
            case "running": return new JSONObject().put("keys", new org.json.JSONArray(Hub.running(this)));
            case "stop": {
                String[] app = Hub.find(this, a.optString("key"));
                if (app == null || "hub".equals(app[0])) throw new Exception("That can't be stopped from here.");
                if (!Hub.prefs(this).getBoolean("root", false)) throw new Exception("Turn on root in Settings to stop apps from here.");
                // stop-app (Android 14+) stops it like Force stop but leaves its alarms and jobs; older Android: force-stop
                String out = Hub.su("am stop-app " + app[5] + " 2>&1").toLowerCase();
                if (out.contains("unknown") || out.contains("error") || out.contains("exception")) Hub.su("am force-stop " + app[5]);
                return new JSONObject().put("note", app[1] + " was stopped.");
            }
            case "forceClose": {
                String[] app = Hub.find(this, a.optString("key"));
                if (app == null || "hub".equals(app[0])) throw new Exception("That can't be force closed from here.");
                final String pkg = app[5], appName = app[1];
                try { getPackageManager().getPackageInfo(pkg, 0); } catch (Exception e) { throw new Exception(appName + " isn't installed on this phone."); }
                if (Hub.prefs(this).getBoolean("root", false)) {
                    if (Hub.su("pidof " + pkg).trim().isEmpty()) return new JSONObject().put("note", appName + " isn't running.");
                    final boolean[] yes = {false};
                    final java.util.concurrent.CountDownLatch done = new java.util.concurrent.CountDownLatch(1);
                    runOnUiThread(() -> new android.app.AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                            .setTitle("Force close " + appName + "?")
                            .setMessage("It's stopped right away, with its background work and alarms it was holding.")
                            .setPositiveButton("Force close", (x, y) -> yes[0] = true)
                            .setNegativeButton("Cancel", null)
                            .setOnDismissListener(x -> done.countDown()).create().show());
                    done.await();
                    if (!yes[0]) return new JSONObject().put("cancelled", true);
                    Hub.su("am force-stop " + pkg);
                    return new JSONObject().put("note", appName + " was force closed.");
                }
                // no root: Android's App info page has the Force stop button
                Intent i = new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
                runOnUiThread(() -> { try { startActivity(i); } catch (Exception e) { toast("Android's App info page didn't open."); } });
                return new JSONObject().put("note", "Tap Force stop on " + appName + "'s App info page (turn on root in Settings to do it from here).");
            }
            case "install": return install(a.optString("key"), a.optBoolean("all"));
        }
        throw new Exception("Not found");
    }

    /** Download the app's APK from its newest GitHub release and hand it to Android to install. */
    /** Install results by session, so "Update all" can wait for each app to really finish before starting the next. */
    private final java.util.Map<Integer, java.util.concurrent.ArrayBlockingQueue<String[]>> results = new java.util.concurrent.ConcurrentHashMap<>();

    private JSONObject install(String key, boolean all) throws Exception {
        String[] app = Hub.find(this, key);
        if (app == null) throw new Exception("Unknown app.");
        if (Hub.useRoot(this)) {                  // root: no Android prompt at all, also for a first install
            java.io.File f = Hub.download(this, key, pct -> js("window.hubProgress&&window.hubProgress(" + JSONObject.quote(key) + "," + pct + ",\"Downloading… " + pct + "%\")"));
            js("window.hubProgress&&window.hubProgress(" + JSONObject.quote(key) + ",100,\"Installing…\")");
            String why = Hub.rootInstall(this, app[5], f);
            if (why.isEmpty()) return new JSONObject().put("note", app[1] + " is " + (all ? "updated." : "installed."));
            return new JSONObject().put("ok", false).put("note", why);
        }
        if (!getPackageManager().canRequestPackageInstalls()) {
            runOnUiThread(() -> startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()))));
            throw new Exception("Allow aGoldenHub to install apps, then tap the button again.");
        }
        JSONObject l = Hub.latestCache(this).optJSONObject(key);
        String url = l == null ? "" : l.optString("url");
        if (url.isEmpty()) throw new Exception("Couldn't find the Android file in the newest release. Check for updates and try again.");
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setInstanceFollowRedirects(false);
        c.setConnectTimeout(15000); c.setReadTimeout(30000);     // a stalled download fails instead of hanging forever
        if (!BuildConfig.UPDATE_TOKEN.isEmpty()) c.setRequestProperty("Authorization", "Bearer " + BuildConfig.UPDATE_TOKEN);
        c.setRequestProperty("Accept", "application/octet-stream");
        int code = c.getResponseCode();
        if (code >= 300 && code < 400) {       // GitHub sends the file from another host, which must not get the token
            String loc = c.getHeaderField("Location");
            c.disconnect();
            c = (HttpURLConnection) new URL(loc).openConnection();
            c.setConnectTimeout(15000); c.setReadTimeout(30000);
            code = c.getResponseCode();
        }
        if (code != 200) throw new Exception("The download failed (" + code + ").");
        long total = c.getContentLengthLong();
        PackageInstaller pi = getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(app[5]);
        if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        final long before = Hub.updatedAt(this, app[5]);
        int id = pi.createSession(params);
        PackageInstaller.Session session = pi.openSession(id);
        try {
            try (InputStream in = c.getInputStream(); OutputStream out = session.openWrite("base.apk", 0, -1)) {
                byte[] buf = new byte[65536];
                long done = 0;
                int n, last = -1;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    done += n;
                    int pct = total > 0 ? (int) (done * 100 / total) : 0;
                    if (pct != last) { last = pct; js("window.hubProgress&&window.hubProgress(" + JSONObject.quote(key) + "," + pct + ",\"Downloading… " + pct + "%\")"); }
                }
                session.fsync(out);
            }
            // aGoldenHub itself restarts when it's replaced, so there's nothing to wait for
            boolean wait = !"hub".equals(app[0]);
            if (wait) results.put(id, new java.util.concurrent.ArrayBlockingQueue<>(1));
            PendingIntent sender = PendingIntent.getBroadcast(this, id, new Intent(installAction).setPackage(getPackageName()).putExtra("name", app[1]).putExtra("sid", id),
                    PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
            session.commit(sender.getIntentSender());
            session.close();
        } catch (Exception e) {
            try { session.abandon(); } catch (Exception ignored) { }
            throw e;
        }
        java.util.concurrent.ArrayBlockingQueue<String[]> q = results.get(id);
        if (q == null) return new JSONObject().put("note", "Installing " + app[1] + "… Android may ask you to confirm.");
        js("window.hubProgress&&window.hubProgress(" + JSONObject.quote(key) + ",100,\"Installing…\")");
        try {
            // Android's answer normally arrives on its own. If it gets lost, the app's own install time still tells
            // that it went through, so this never sits waiting on an update that already happened.
            long t0 = System.currentTimeMillis();
            String[] r = null;
            boolean seen = false;
            while (System.currentTimeMillis() - t0 < 180000) {
                r = q.poll(1, java.util.concurrent.TimeUnit.SECONDS);
                if (r != null) break;
                if (Hub.updatedAt(this, app[5]) != before) { seen = true; break; }
            }
            Hub.log("install " + app[5] + ": " + (r != null ? r[0] + " " + r[1] : seen ? "installed (Android's answer never came)" : "no answer in 3 minutes") + ", " + (System.currentTimeMillis() - t0) / 1000 + " s");
            if (seen || (r != null && "ok".equals(r[0]))) return new JSONObject().put("note", app[1] + " is updated.");
            if (r == null) {
                try { pi.abandonSession(id); } catch (Exception ignored) { }
                return new JSONObject().put("ok", false).put("note", "Android didn't finish it in 3 minutes");
            }
            return new JSONObject().put("ok", false).put("note", r[1]);
        } finally { results.remove(id); }
    }

    private void registerInstallReceiver() {
        installAction = getPackageName() + ".INSTALL_RESULT";
        installReceiver = new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) {
                int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                java.util.concurrent.ArrayBlockingQueue<String[]> q = results.get(i.getIntExtra("sid", -1));
                if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    Intent confirm = i.getParcelableExtra(Intent.EXTRA_INTENT);
                    if (confirm != null) { confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); startActivity(confirm); }
                } else if (st == PackageInstaller.STATUS_SUCCESS) {
                    if (q != null) q.offer(new String[]{"ok", ""});
                    else { toast(i.getStringExtra("name") + " is installed."); js("window.hubRefresh&&window.hubRefresh()"); }
                } else {
                    String why = String.valueOf(i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
                    String msg = why.contains("signatures") || why.contains("INSTALL_FAILED_UPDATE_INCOMPATIBLE")
                            ? "the installed copy was signed with a different key. Uninstall it, then install again from here"
                            : st == PackageInstaller.STATUS_FAILURE_ABORTED ? "the install was cancelled" : "it didn't install: " + why;
                    if (q != null) q.offer(new String[]{"fail", msg});
                    else { toast(i.getStringExtra("name") + ": " + msg + "."); js("window.hubRefresh&&window.hubRefresh()"); }
                }
            }
        };
        IntentFilter f = new IntentFilter(installAction);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(installReceiver, f, Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(installReceiver, f);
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
