package com.agolden.kit;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.function.Consumer;

/* updateCheck / updateInstall (host-bridge.md): the newest GitHub release of the app and its APK. What differs per app
 * comes in through the constructor: the GitHub repository, the app's name (the APK asset is "<name>.apk", the
 * User-Agent "<name>-Android", and it is named in one message), its version and the optional GitHub token (the app's
 * own BuildConfig.VERSION_NAME and BuildConfig.UPDATE_TOKEN, not this library's).
 * Ported from the released aGoldenNoise's MainActivity (checkUpdate / installUpdate): the same release, asset name and
 * token handling; the released aGoldenSpecs's was the same. Changed: the APK goes to Android's PackageInstaller in a
 * session, as aGoldenHub installs apps (its own code: apps/app-store/android/app/src/main/java/com/agolden/hub/
 * MainActivity.java → install), instead of a cached file opened through androidx's FileProvider, so the app needs no
 * AndroidX library and no provider. The app's manifest holds INTERNET and REQUEST_INSTALL_PACKAGES. */
public final class Updates {
    private final String releases;
    private final String apkName;
    private final String appName;
    private final String version;
    private final String token;

    private final Activity a;
    private final Consumer<String> js;
    private final Consumer<String> toast;
    private final String action;
    private BroadcastReceiver receiver;
    /** the newest release's APK (its GitHub API address), from the last check */
    private volatile String apkUrl;

    /**
     * @param js      runs code in the page (progress: window.updateProgress)
     * @param toast   shows a message (why an install failed)
     * @param repo    the GitHub repository, "owner/name"
     * @param appName the app's name: the release's APK is "<appName>.apk"
     * @param version this copy's version (the app's BuildConfig.VERSION_NAME)
     * @param token   a GitHub token for the check and download, "" for none (the app's BuildConfig.UPDATE_TOKEN)
     */
    public Updates(Activity a, Consumer<String> js, Consumer<String> toast, String repo, String appName, String version, String token) {
        this.releases = "https://api.github.com/repos/" + repo + "/releases/latest";
        this.apkName = appName + ".apk";
        this.appName = appName;
        this.version = version;
        this.token = token == null ? "" : token;
        this.a = a;
        this.js = js;
        this.toast = toast;
        this.action = a.getPackageName() + ".INSTALL_RESULT";
    }

    /** {available, latest, current}. Errors: "network", "http-<status>". */
    public JSONObject check() throws Exception {
        String current = version;
        HttpURLConnection c = null;
        try {
            c = github(releases, "application/vnd.github+json");
            int code = c.getResponseCode();
            if (code != 200) throw new Exception("http-" + code);
            JSONObject rel = new JSONObject(Net.readAll(c.getInputStream()));
            String latest = rel.optString("tag_name", "").replaceFirst("^v", "");
            JSONArray assets = rel.optJSONArray("assets");
            String url = null;
            for (int i = 0; assets != null && i < assets.length(); i++) {
                JSONObject asset = assets.getJSONObject(i);
                if (apkName.equals(asset.optString("name"))) url = asset.optString("url");
            }
            apkUrl = url;          // kept even when it's this version: Force update reinstalls it
            JSONObject out = new JSONObject().put("available", url != null && cmp(latest, current) > 0).put("current", current);
            if (!latest.isEmpty()) out.put("latest", latest);
            return out;
        } catch (IOException | JSONException e) {
            throw new Exception("network");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** Downloads the newest APK into an install session and commits it: Android asks to install. Errors: "permission",
     *  "no-asset", "network", "http-<status>", "write". Progress through window.updateProgress. */
    public JSONObject install() throws Exception {
        if (!a.getPackageManager().canRequestPackageInstalls()) {
            a.runOnUiThread(() -> {
                try { a.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName()))); } catch (Exception ignored) { }
            });
            throw new Exception("permission");
        }
        if (apkUrl == null) check();          // the app restarted since the page last checked
        String url = apkUrl;
        if (url == null) throw new Exception("no-asset");
        HttpURLConnection c = null;
        PackageInstaller pi = a.getPackageManager().getPackageInstaller();
        PackageInstaller.Session session = null;
        try {
            // GitHub answers the asset request with a redirect to its file host, which must not get the token
            c = github(url, "application/octet-stream");
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) {
                String loc = c.getHeaderField("Location");
                c.disconnect();
                c = (HttpURLConnection) new URL(loc).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                code = c.getResponseCode();
            }
            if (code != 200) throw new Exception("http-" + code);
            long total = c.getContentLengthLong();
            PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            params.setAppPackageName(a.getPackageName());
            if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
            int id = pi.createSession(params);
            session = pi.openSession(id);
            try (InputStream in = c.getInputStream(); OutputStream out = session.openWrite("base.apk", 0, total > 0 ? total : -1)) {
                byte[] buf = new byte[65536];
                long done = 0;
                int n, last = -1;
                while ((n = in.read(buf)) != -1) {
                    out.write(buf, 0, n);
                    done += n;
                    int pct = total > 0 ? (int) (done * 100 / total) : 0;
                    if (pct != last) { last = pct; js.accept("window.updateProgress&&window.updateProgress(" + pct + ")"); }
                }
                session.fsync(out);
            }
            PendingIntent sender = PendingIntent.getBroadcast(a, id, new Intent(action).setPackage(a.getPackageName()),
                PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
            session.commit(sender.getIntentSender());
            session.close();
            return new JSONObject();
        } catch (IOException e) {
            if (session != null) { try { session.abandon(); } catch (Exception ignored) { } }
            String m = String.valueOf(e.getMessage());          // the phone is full: "write"; anything else: the download broke
            throw new Exception(m.contains("ENOSPC") || m.contains("No space") ? "write" : "network");
        } catch (Exception e) {
            if (session != null) { try { session.abandon(); } catch (Exception ignored) { } }
            throw e;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** Android's answer to an install: asks the user when it must, says why when it failed. Success replaces this app. */
    public void register() {
        receiver = new BroadcastReceiver() {
            @Override public void onReceive(Context ctx, Intent i) {
                int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    Intent confirm = i.getParcelableExtra(Intent.EXTRA_INTENT);
                    if (confirm != null) {
                        confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        try { a.startActivity(confirm); } catch (Exception e) { toast.accept("Android's install screen didn't open."); }
                    }
                } else if (st != PackageInstaller.STATUS_SUCCESS && st != PackageInstaller.STATUS_FAILURE_ABORTED) {
                    String why = String.valueOf(i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
                    toast.accept(why.contains("signatures") || why.contains("INSTALL_FAILED_UPDATE_INCOMPATIBLE")
                        ? "The update is signed with a different key than this copy. Uninstall " + appName + ", then install the new version."
                        : "The update didn't install: " + why);
                }
            }
        };
        IntentFilter f = new IntentFilter(action);
        if (Build.VERSION.SDK_INT >= 33) a.registerReceiver(receiver, f, Context.RECEIVER_NOT_EXPORTED);
        else a.registerReceiver(receiver, f);
    }
    public void unregister() {
        if (receiver != null) { try { a.unregisterReceiver(receiver); } catch (Exception ignored) { } receiver = null; }
    }

    private HttpURLConnection github(String url, String accept) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setInstanceFollowRedirects(false);
        c.setRequestProperty("Accept", accept);
        c.setRequestProperty("User-Agent", appName + "-Android");
        c.setRequestProperty("X-GitHub-Api-Version", "2022-11-28");
        if (!token.isEmpty()) c.setRequestProperty("Authorization", "Bearer " + token);
        return c;
    }

    /** -1, 0, 1 as version a is older, the same, newer than b. Twin: Hub.cmp in aGoldenHub's Android app, itself the
     *  twin of compareVersions in packages/types/src/versions.ts. */
    public static int cmp(String a, String b) {
        String[] x = a.replaceFirst("^v", "").split("\\."), y = b.replaceFirst("^v", "").split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = i < x.length ? num(x[i]) : 0, q = i < y.length ? num(y[i]) : 0;
            if (p != q) return p > q ? 1 : -1;
        }
        return 0;
    }

    /** Parses the leading numeric portion of a version component without a regular expression. */
    private static int num(String s) {
        int value = 0;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c < '0' || c > '9') break;
            int digit = c - '0';
            if (value > (Integer.MAX_VALUE - digit) / 10) return 0;
            value = value * 10 + digit;
        }
        return value;
    }
}
