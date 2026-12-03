package com.agolden.goldennoise;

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

/* updateCheck / updateInstall (host-bridge.md): the newest GitHub release of aGoldenNoise and its APK.
 * Ported from the released aGoldenNoise's MainActivity (checkUpdate / installUpdate): the same release, asset name and
 * token handling. Changed: the APK goes to Android's PackageInstaller in a session, as aGoldenHub installs apps (twin:
 * apps/app-store/android/app/src/main/java/com/agolden/hub/MainActivity.java → install), instead of a cached file
 * opened through androidx's FileProvider, so this app needs no AndroidX library and no provider. */
final class Updates {
    private static final String RELEASES = "https://api.github.com/repos/SirGoldenTaco/agoldennoise-public/releases/latest";
    private static final String APK_NAME = "aGoldenNoise.apk";

    private final Activity a;
    private final Consumer<String> js;
    private final Consumer<String> toast;
    private final String action;
    private BroadcastReceiver receiver;
    /** the newest release's APK (its GitHub API address), its SHA-256 and size as GitHub lists them, from the last check */
    private volatile String apkUrl, apkSha = "";
    private volatile long apkSize = 0;

    Updates(Activity a, Consumer<String> js, Consumer<String> toast) {
        this.a = a;
        this.js = js;
        this.toast = toast;
        this.action = a.getPackageName() + ".INSTALL_RESULT";
    }

    /** {available, latest, current}. Errors: "network", "http-<status>", "bad-answer" (GitHub's answer isn't a release). */
    JSONObject check() throws Exception {
        String current = BuildConfig.VERSION_NAME;
        HttpURLConnection c = null;
        try {
            c = github(RELEASES, "application/vnd.github+json");
            int code = c.getResponseCode();
            if (code != 200) throw new Exception("http-" + code);
            JSONObject rel = new JSONObject(Net.readAll(c.getInputStream()));
            String latest = rel.optString("tag_name", "").replaceFirst("^v", "");
            JSONArray assets = rel.optJSONArray("assets");
            String url = null, sha = "";
            long size = 0;
            for (int i = 0; assets != null && i < assets.length(); i++) {
                JSONObject asset = assets.optJSONObject(i);
                if (asset == null || !APK_NAME.equals(asset.optString("name"))) continue;
                url = asset.optString("url");
                sha = asset.optString("digest").replaceFirst("^sha256:", "").toLowerCase(java.util.Locale.ROOT);
                size = asset.optLong("size", 0);
            }
            apkUrl = url;          // kept even when it's this version: Force update reinstalls it
            apkSha = sha;
            apkSize = size;
            JSONObject out = new JSONObject().put("available", url != null && cmp(latest, current) > 0).put("current", current);
            if (!latest.isEmpty()) out.put("latest", latest);
            return out;
        } catch (IOException e) {
            throw new Exception("network");
        } catch (JSONException e) {          // GitHub was reached, but its answer isn't a release: not the connection
            throw new Exception("bad-answer");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** Downloads the newest APK into an install session and commits it: Android asks to install. Only an APK that is
     *  exactly the file GitHub lists (size and SHA-256) is committed. Errors: "permission", "no-asset" (also: GitHub gave
     *  no SHA-256), "network", "http-<status>", "checksum", "write". Progress through window.updateProgress. */
    JSONObject install() throws Exception {
        if (!a.getPackageManager().canRequestPackageInstalls()) {
            a.runOnUiThread(() -> {
                try { a.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName()))); } catch (Exception ignored) { }
            });
            throw new Exception("permission");
        }
        if (apkUrl == null) check();          // the app restarted since the page last checked
        String url = apkUrl, sha = apkSha;
        long size = apkSize;
        if (url == null || !sha.matches("[0-9a-f]{64}") || size <= 0) throw new Exception("no-asset");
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
                if (loc == null || !loc.startsWith("https://")) throw new Exception("network");
                c = (HttpURLConnection) new URL(loc).openConnection();
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                code = c.getResponseCode();
            }
            if (code != 200) throw new Exception("http-" + code);
            long total = size;
            java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
            PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            params.setAppPackageName(a.getPackageName());
            if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
            int id = pi.createSession(params);
            session = pi.openSession(id);
            try (InputStream in = c.getInputStream(); OutputStream out = session.openWrite("base.apk", 0, total)) {
                byte[] buf = new byte[65536];
                long done = 0;
                int n, last = -1;
                while ((n = in.read(buf)) != -1) {
                    if (done + n > total) throw new Exception("checksum");
                    out.write(buf, 0, n);
                    md.update(buf, 0, n);
                    done += n;
                    int pct = (int) (done * 100 / total);
                    if (pct != last) { last = pct; js.accept("window.updateProgress&&window.updateProgress(" + pct + ")"); }
                }
                if (done != total) throw new Exception("network");          // the connection ended early
                StringBuilder hex = new StringBuilder();
                for (byte b : md.digest()) hex.append(String.format("%02x", b));
                if (!hex.toString().equals(sha)) throw new Exception("checksum");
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
    void register() {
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
                        ? "The update is signed with a different key than this copy. Uninstall aGoldenNoise, then install the new version."
                        : "The update didn't install: " + why);
                }
            }
        };
        IntentFilter f = new IntentFilter(action);
        if (Build.VERSION.SDK_INT >= 33) a.registerReceiver(receiver, f, Context.RECEIVER_NOT_EXPORTED);
        else a.registerReceiver(receiver, f);
    }
    void unregister() {
        if (receiver != null) { try { a.unregisterReceiver(receiver); } catch (Exception ignored) { } receiver = null; }
    }

    private static HttpURLConnection github(String url, String accept) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setInstanceFollowRedirects(false);
        c.setRequestProperty("Accept", accept);
        c.setRequestProperty("User-Agent", "aGoldenNoise-Android");
        c.setRequestProperty("X-GitHub-Api-Version", "2022-11-28");
        if (!BuildConfig.UPDATE_TOKEN.isEmpty()) c.setRequestProperty("Authorization", "Bearer " + BuildConfig.UPDATE_TOKEN);
        return c;
    }

    /** -1, 0, 1 as version a is older, the same, newer than b. Twin: Hub.cmp in aGoldenHub's Android app, itself the
     *  twin of compareVersions in packages/types/src/versions.ts. */
    static int cmp(String a, String b) {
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
