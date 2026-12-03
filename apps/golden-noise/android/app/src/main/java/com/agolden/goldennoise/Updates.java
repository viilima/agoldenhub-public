package com.agolden.goldennoise;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.provider.Settings;

import com.agolden.shared.Apk;
import com.agolden.shared.Http;
import com.agolden.shared.Versions;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.net.HttpURLConnection;
import java.util.function.Consumer;

/* updateCheck / updateInstall (host-bridge.md): the newest GitHub release of aGoldenNoise and its APK.
 * Ported from the released aGoldenNoise's MainActivity (checkUpdate / installUpdate): the same release, asset name and
 * token handling. Changed: the APK goes to Android's PackageInstaller in a session, as aGoldenHub installs apps (both
 * through packages/android-shared: Http, Apk), instead of a cached file opened through androidx's FileProvider, so this app needs no AndroidX library and no provider. */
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
            JSONObject rel = new JSONObject(Http.readAll(c.getInputStream()));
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
            JSONObject out = new JSONObject().put("available", url != null && Versions.cmp(latest, current) > 0).put("current", current);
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
            c = Http.follow(github(url, "application/octet-stream"));          // https only, no further redirect
            int code = c.getResponseCode();
            if (code != 200) throw new Exception("http-" + code);
            int id = Apk.session(pi, a.getPackageName());
            session = pi.openSession(id);
            try {
                Apk.writeChecked(session, c.getInputStream(), size, pct -> js.accept("window.updateProgress&&window.updateProgress(" + pct + ")"), (done, got) -> {
                    if (done != size) throw new Exception("network");          // the connection ended early
                    if (!Apk.hex(got).equals(sha)) throw new Exception("checksum");
                });
            } catch (Apk.TooBig e) { throw new Exception("checksum"); }
            Apk.commit(a, session, id, new Intent(action).setPackage(a.getPackageName()));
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
                    toast.accept(Apk.wrongKey(why)
                        ? "The update is signed with a different key than this copy. Uninstall aGoldenNoise, then install the new version."
                        : "The update didn't install: " + why);
                }
            }
        };
        Apk.listen(a, receiver, action);
    }
    void unregister() {
        if (receiver != null) { try { a.unregisterReceiver(receiver); } catch (Exception ignored) { } receiver = null; }
    }

    private static HttpURLConnection github(String url, String accept) throws IOException {
        HttpURLConnection c = Http.get(url, accept, BuildConfig.UPDATE_TOKEN);
        c.setRequestProperty("User-Agent", "aGoldenNoise-Android");
        c.setRequestProperty("X-GitHub-Api-Version", "2022-11-28");
        return c;
    }
}
