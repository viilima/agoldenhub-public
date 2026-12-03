package com.agolden.hub;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/** The list of aGolden apps, what's installed on this phone, and the newest versions on GitHub. */
final class Hub {
    private Hub() { }
    static final String OWNER = "viilima";
    static final long CHECK_EVERY = 3 * 3600 * 1000L;

    private static String[][] apps;

    /** The phone's apps: the entries of catalog.json (the list the page and the desktop app use too, shipped in this
     *  APK's assets) that have an "android": { package, apk }. Each row: key, name, icon, description, GitHub repo,
     *  Android package, APK file in the release, platforms ("both" when there is a Windows or Linux version too). */
    static synchronized String[][] apps(Context c) {
        if (apps != null) return apps;
        List<String[]> out = new ArrayList<>();
        JSONArray all;
        try { all = new JSONArray(readAll(c.getAssets().open("catalog.json"))); }
        catch (Exception e) { log("catalog.json couldn't be read: " + e); return new String[0][]; }   // not kept: the next call tries again
        // one bad row is skipped on its own, so it can't take the apps after it with it
        for (int i = 0; i < all.length(); i++) {
            try {
                JSONObject e = all.getJSONObject(i), an = e.optJSONObject("android");
                if (an == null) continue;
                String repo = e.getString("repo");
                if (!REPO.matcher(repo).matches()) throw new Exception("repo \"" + repo + "\" isn't a plain repo name");
                boolean desktop = e.optJSONObject("win") != null || e.optJSONObject("linux") != null;
                out.add(new String[]{e.getString("key"), e.getString("name"), e.optString("icon"), e.optString("desc"), repo,
                        an.getString("package"), an.getString("apk"), desktop ? "both" : "android"});
            } catch (Exception e) { log("catalog.json row " + i + " skipped: " + e); }
        }
        return apps = out.toArray(new String[0][]);
    }
    /** A GitHub repo name: what goes into the API URL. */
    static final java.util.regex.Pattern REPO = java.util.regex.Pattern.compile("[A-Za-z0-9._-]+");

    static String[] find(Context c, String key) { for (String[] a : apps(c)) if (a[0].equals(key)) return a; return null; }
    static SharedPreferences prefs(Context c) {
        if (logFile == null) logFile = new java.io.File(c.getApplicationContext().getFilesDir(), "update-log.txt");   // every way in (the page, the check, the job) reads prefs first
        return c.getSharedPreferences("hub", Context.MODE_PRIVATE);
    }

    static int cmp(String a, String b) {
        String[] x = a.replaceFirst("^v", "").split("\\."), y = b.replaceFirst("^v", "").split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = i < x.length ? num(x[i]) : 0, q = i < y.length ? num(y[i]) : 0;
            if (p != q) return p > q ? 1 : -1;
        }
        return 0;
    }
    private static int num(String s) { try { return Integer.parseInt(s.replaceAll("\\D.*$", "")); } catch (Exception e) { return 0; } }

    static String installedVersion(Context c, String pkg) {
        try { PackageInfo pi = c.getPackageManager().getPackageInfo(pkg, 0); return pi.versionName == null ? "?" : pi.versionName; }
        catch (Exception e) { return null; }
    }

    static String readAll(InputStream in) throws Exception {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
        in.close();
        return b.toString("UTF-8");
    }

    // ------------------------------------------------------------------ root: installs without any prompt
    /** Runs a command as root and returns what it printed ("" without root, or when it didn't finish in 20 s: a root
     *  prompt nobody answers must not hold up the status). stderr is read with stdout, so a chatty command can't block. */
    static String su(String cmd) {
        Process p = null;
        try {
            p = new ProcessBuilder("su", "-c", cmd).redirectErrorStream(true).start();
            p.getOutputStream().close();
            final Process fp = p;
            final StringBuilder sb = new StringBuilder();
            Thread rd = new Thread(() -> { try { String o = readAll(fp.getInputStream()); synchronized (sb) { sb.append(o); } } catch (Exception ignored) { } });
            rd.start();
            if (!p.waitFor(20, TimeUnit.SECONDS)) { log("su: \"" + cmd + "\" didn't finish in 20 s and was stopped"); return ""; }
            rd.join(2000);
            synchronized (sb) { return sb.toString(); }
        } catch (Exception e) { return ""; }
        finally { if (p != null) p.destroy(); }
    }

    static boolean useRoot(Context c) { return prefs(c).getBoolean("root", false); }

    /** Keys of the apps running right now (root: one shell for all of them; without root Android doesn't say). */
    static List<String> running(Context c) {
        List<String> out = new ArrayList<>();
        if (!useRoot(c)) return out;
        StringBuilder cmd = new StringBuilder();
        for (String[] a : apps(c)) if (!"hub".equals(a[0])) cmd.append("pidof ").append(a[5]).append(" >/dev/null && echo ").append(a[0]).append(";");
        for (String line : su(cmd.toString()).split("\n")) if (!line.trim().isEmpty()) out.add(line.trim());
        return out;
    }

    interface Progress { void at(int pct); }

    /** Downloads the newest APK of an app into a file. It is used only when it is exactly the file GitHub lists for that
     *  release: same size and same SHA-256 (it may then be installed as root, so nothing unchecked gets that far). */
    static java.io.File download(Context c, String key, Progress pr) throws Exception {
        String[] app = find(c, key);
        JSONObject l = latestCache(c).optJSONObject(key);
        String url = l == null ? "" : l.optString("url"), sha = l == null ? "" : l.optString("sha");
        long size = l == null ? 0 : l.optLong("size", 0);
        if (app == null || url.isEmpty()) throw new Exception("Couldn't find the Android file in the newest release. Check for updates and try again.");
        if (!SHA.matcher(sha).matches() || size <= 0) throw new Exception("GitHub didn't give this file's SHA-256, so it isn't installed. Check for updates and try again.");
        if (!url.startsWith("https://api.github.com/")) throw new Exception("The newest release points somewhere other than GitHub, so it isn't downloaded.");
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setInstanceFollowRedirects(false);
        h.setConnectTimeout(15000); h.setReadTimeout(30000);
        if (!BuildConfig.UPDATE_TOKEN.isEmpty()) h.setRequestProperty("Authorization", "Bearer " + BuildConfig.UPDATE_TOKEN);
        h.setRequestProperty("Accept", "application/octet-stream");
        int code = h.getResponseCode();
        if (code >= 300 && code < 400) {       // GitHub sends the file from another host, which must not get the token
            String loc = h.getHeaderField("Location");
            h.disconnect();
            if (loc == null || !loc.startsWith("https://")) throw new Exception("GitHub sent the download somewhere that isn't https, so it wasn't followed.");
            h = (HttpURLConnection) new URL(loc).openConnection();
            h.setInstanceFollowRedirects(false);
            h.setConnectTimeout(15000); h.setReadTimeout(30000);
            code = h.getResponseCode();
        }
        if (code != 200) throw new Exception("The download failed (" + code + ").");
        long total = h.getContentLengthLong(), done = 0;
        java.io.File f = new java.io.File(c.getCacheDir(), key + ".apk");
        java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
        try (InputStream in = h.getInputStream(); java.io.OutputStream out = new java.io.FileOutputStream(f)) {
            byte[] buf = new byte[65536];
            int n, last = -1;
            while ((n = in.read(buf)) > 0) {
                if (done + n > size) throw new Exception("The download is bigger than GitHub says the file is, so it wasn't used.");
                out.write(buf, 0, n);
                md.update(buf, 0, n);
                done += n;
                int pct = (int) (done * 100 / size);
                if (pct != last && pr != null) { last = pct; pr.at(pct); }
            }
        } catch (Exception e) { f.delete(); throw e; }
        String why = done != size || (total > 0 && total != done) ? "The download stopped early (" + done + " of " + size + " bytes). Try again."
                : !hex(md.digest()).equals(sha) ? "The download didn't match the SHA-256 GitHub lists for it, so it wasn't used. Try again." : "";
        if (!why.isEmpty()) { f.delete(); throw new Exception(why); }
        return f;
    }
    /** A SHA-256 as GitHub lists it once "sha256:" is taken off: 64 lower-case hex digits. */
    static final java.util.regex.Pattern SHA = java.util.regex.Pattern.compile("[0-9a-f]{64}");
    static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x)); return s.toString(); }

    /** When Android last replaced this app (0 = not installed). Changes exactly when an install really went through. */
    static long updatedAt(Context c, String pkg) {
        try { return c.getPackageManager().getPackageInfo(pkg, 0).lastUpdateTime; } catch (Exception e) { return 0; }
    }

    /** the update log (files/update-log.txt), set by the first prefs(); null before that (lines then go to logcat only) */
    static volatile java.io.File logFile;
    private static final Object LOG_LOCK = new Object();
    /** A line in the update log, with its time, and in logcat. Kept on this device only (nothing is sent anywhere); the
     *  last 500 lines are kept. Never throws: a line that can't be written is in logcat all the same. */
    static void log(final String line) {
        android.util.Log.i("hub", line);
        final java.io.File f = logFile;
        if (f == null) return;
        String stamp = new java.text.SimpleDateFormat("yyyy-MM-dd HH:mm:ss", java.util.Locale.ROOT).format(new java.util.Date());
        synchronized (LOG_LOCK) {
            try {
                try (java.io.FileOutputStream o = new java.io.FileOutputStream(f, true)) {
                    o.write((stamp + "  " + line.replace('\n', ' ').replace('\r', ' ') + "\n").getBytes(java.nio.charset.StandardCharsets.UTF_8));
                }
                if (f.length() > 64 * 1024) {
                    String[] all = readLog(f).split("\n");
                    if (all.length > 560) {
                        StringBuilder kept = new StringBuilder();
                        for (int i = all.length - 500; i < all.length; i++) kept.append(all[i]).append('\n');
                        java.io.File t = new java.io.File(f.getPath() + ".tmp");
                        try (java.io.FileOutputStream o = new java.io.FileOutputStream(t)) {
                            o.write(kept.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
                            o.getFD().sync();
                        }
                        if (!t.renameTo(f)) t.delete();
                    }
                }
            } catch (Exception e) { android.util.Log.w("hub", "update log: " + e); }
        }
    }
    /** the update log's text, "" when there is none */
    static String readLog(java.io.File f) {
        try (InputStream in = new java.io.FileInputStream(f)) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            for (int n; (n = in.read(buf)) > 0; ) b.write(buf, 0, n);
            return b.toString("UTF-8");
        } catch (Exception e) { return ""; }
    }
    /** the "updateLog" call: { clear } deletes it, { note } adds a summary line, {} answers { text } (its last 500 lines) */
    static JSONObject updateLog(JSONObject a) throws Exception {
        java.io.File f = logFile;
        JSONObject out = new JSONObject();
        if (f == null) return out.put("text", "");
        if (a.optBoolean("clear")) {
            synchronized (LOG_LOCK) { if (f.exists() && !f.delete()) throw new Exception("The log couldn't be cleared."); }
            return out;
        }
        String note = a.optString("note");
        if (!note.isEmpty()) { log("summary: " + note); return out; }
        synchronized (LOG_LOCK) { return out.put("text", readLog(f)); }
    }

    /** Installs an APK with root: no prompt, also for a first install. Returns "" when it worked, or why it didn't.
     *  Never waits forever: after 2 minutes the command is stopped, and what Android says about the app decides. */
    static String rootInstall(Context c, String pkg, java.io.File apk) {
        long before = updatedAt(c, pkg), t0 = System.currentTimeMillis();
        String out = "";
        boolean timedOut = false;
        Process p = null;
        try {
            p = new ProcessBuilder("su", "-c", "pm install -r -S " + apk.length() + " -i " + c.getPackageName() + " < '" + apk.getAbsolutePath() + "' 2>&1").redirectErrorStream(true).start();
            p.getOutputStream().close();
            final Process fp = p;
            final StringBuilder sb = new StringBuilder();
            Thread rd = new Thread(() -> { try { String o = readAll(fp.getInputStream()); synchronized (sb) { sb.append(o); } } catch (Exception ignored) { } });
            rd.start();
            if (!p.waitFor(120, TimeUnit.SECONDS)) { timedOut = true; p.destroy(); su("pkill -f 'pm install -r -S " + apk.length() + "'"); }
            rd.join(3000);
            synchronized (sb) { out = sb.toString().trim(); }
        } catch (Exception e) {
            out = "";
        } finally {
            if (p != null) p.destroy();
        }
        apk.delete();
        boolean changed = updatedAt(c, pkg) != before;
        log("root install " + pkg + ": " + (changed ? "installed" : "NOT installed") + (timedOut ? ", the command hung and was stopped" : "") + ", " + (System.currentTimeMillis() - t0) / 1000 + " s, said: " + (out.length() > 200 ? out.substring(0, 200) : out));
        if (changed || out.contains("Success")) return "";
        if (timedOut) return "the install didn't answer for 2 minutes and was stopped";
        if (out.isEmpty()) return "root access was refused (allow aGoldenHub in APatch)";
        return out.contains("INSTALL_FAILED_UPDATE_INCOMPATIBLE") || out.contains("signatures") ? "the installed copy was signed with a different key. Uninstall it, then install again from here" : out.replace("Failure ", "");
    }

    /** Updates everything that has a new version, quietly (root). aGoldenHub itself goes last: replacing it ends this run. */
    static List<String> autoUpdate(Context c) {
        List<String> did = new ArrayList<>();
        List<String[]> ups = updates(c);
        ups.sort((x, y) -> Boolean.compare("hub".equals(x[0]), "hub".equals(y[0])));
        for (String[] u : ups) {
            try {
                java.io.File f = download(c, u[0], null);
                if ("hub".equals(u[0])) prefs(c).edit().putString("autoDid", String.join(", ", did)).apply();
                if (rootInstall(c, find(c, u[0])[5], f).isEmpty()) did.add(u[1] + " " + u[2]);
            } catch (Exception ignored) { }
        }
        return did;
    }

    static JSONObject latestCache(Context c) {
        try { return new JSONObject(prefs(c).getString("latest", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    /** Ask GitHub for the newest release of every app (needs the read-only token built into this app).
     *  All at once with short timeouts, so the background check finishes well inside Android's time limit. */
    static void fetchLatest(Context c) { fetchLatest(c, false); }

    /** manual = the person asked (pull down): slower connections get more time and one more try. The background check
     *  keeps the short limits. */
    static void fetchLatest(Context c, boolean manual) {
        JSONObject all = latestCache(c);
        String[][] list = apps(c);
        ExecutorService pool = Executors.newFixedThreadPool(Math.max(1, list.length));
        for (String[] a : list) pool.execute(() -> fetchOne(all, a, manual));
        pool.shutdown();
        try { pool.awaitTermination(manual ? 40 : 8, TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
        pool.shutdownNow();
        synchronized (all) {
            prefs(c).edit().putString("latest", all.toString()).putLong("checkedAt", System.currentTimeMillis()).apply();
        }
    }

    private static void fetchOne(JSONObject all, String[] a, boolean manual) {
        JSONObject o = new JSONObject();       // a copy, so a slow answer can't change what's being saved
        synchronized (all) { JSONObject old = all.optJSONObject(a[0]); if (old != null) try { o = new JSONObject(old.toString()); } catch (Exception ignored) { } }
        for (int attempt = 0; attempt < (manual ? 2 : 1); attempt++) {
            if (fetchInto(o, a, manual ? 12000 : 6000)) break;
            if (manual && attempt == 0) try { Thread.sleep(1000); } catch (InterruptedException e) { break; }
        }
        synchronized (all) { try { all.put(a[0], o); } catch (Exception ignored) { } }
    }

    /** One try. False when GitHub couldn't be reached or had a hiccup (worth another try). */
    private static boolean fetchInto(JSONObject o, String[] a, int timeout) {
        HttpURLConnection h;
        int code;
        try {
            h = (HttpURLConnection) new URL("https://api.github.com/repos/" + OWNER + "/" + a[4] + "/releases/latest").openConnection();
            h.setInstanceFollowRedirects(false);   // the token goes to api.github.com only, never to where a redirect points
            if (!BuildConfig.UPDATE_TOKEN.isEmpty()) h.setRequestProperty("Authorization", "Bearer " + BuildConfig.UPDATE_TOKEN);
            h.setRequestProperty("Accept", "application/vnd.github+json");
            // unchanged since last time: GitHub answers 304 with nothing to download (faster, and saves the hourly limit).
            // Only when the cache already has the file's SHA-256 (older caches don't, and the install needs it).
            if (!o.optString("etag").isEmpty() && !o.optString("version").isEmpty() && !o.optString("sha").isEmpty()) h.setRequestProperty("If-None-Match", o.optString("etag"));
            h.setConnectTimeout(timeout); h.setReadTimeout(timeout);
            code = h.getResponseCode();
        } catch (Exception e) {
            put(o, "error", "Couldn't reach GitHub.");
            return false;
        }
        if (code == 304) { o.remove("error"); return true; }
        if (code != 200) {
            put(o, "error", failMessage(h, code));
            return code < 500 && code != 429;
        }
        try {
            JSONObject rel = new JSONObject(readAll(h.getInputStream()));
            String url = "", sha = "";
            long size = 0;
            JSONArray assets = rel.getJSONArray("assets");
            for (int i = 0; i < assets.length(); i++) {
                JSONObject as = assets.optJSONObject(i);
                if (as == null || !a[6].equals(as.optString("name"))) continue;
                url = as.optString("url");
                size = as.optLong("size", 0);
                sha = as.optString("digest").replaceFirst("^sha256:", "").toLowerCase(java.util.Locale.ROOT);
            }
            o.put("version", rel.getString("tag_name").replaceFirst("^v", "")).put("url", url).put("sha", sha).put("size", size);
            String tag = h.getHeaderField("ETag");
            if (tag != null) o.put("etag", tag);
            o.remove("error");
            return true;
        } catch (java.io.IOException e) {
            put(o, "error", "The connection to GitHub broke off.");
            return false;
        } catch (Exception e) {      // reached GitHub, but its answer isn't a release: another try won't help
            log("GitHub's answer for " + a[4] + " couldn't be read: " + e);
            put(o, "error", "GitHub gave an answer that isn't a release.");
            return true;
        }
    }
    private static void put(JSONObject o, String k, String v) { try { o.put(k, v); } catch (Exception ignored) { } }

    /** What a refused answer means. GitHub answers 403 or 429 with no requests left when its hourly limit is used up,
     *  which is not the same as a token that can't see the repo. */
    static String failMessage(HttpURLConnection h, int code) {
        if ((code == 403 || code == 429) && "0".equals(h.getHeaderField("x-ratelimit-remaining"))) {
            long reset = 0;
            try { reset = Long.parseLong(h.getHeaderField("x-ratelimit-reset")); } catch (Exception ignored) { }
            long mins = reset > 0 ? Math.max(1, (reset * 1000 - System.currentTimeMillis() + 59999) / 60000) : 0;
            return mins > 0 ? "GitHub's hourly limit is used up: try again in " + mins + " min." : "GitHub's hourly limit is used up: try again later.";
        }
        if (code == 404 || code == 401 || code == 403) return "The update token can't see this repo (add it to the \"app updates\" token).";
        if (code >= 300 && code < 400) return "GitHub moved this repo (" + code + "): its name in catalog.json needs updating.";
        return "GitHub answered " + code;
    }

    /* How much each app is used, for the order of the list: minutes on screen over the last 30 days, plus 5 for each time
       it was brought to the front from another app. Android's usage access is switched on with root (appops). */
    private static java.util.Map<String, Long> usageCache = null;
    private static long usageAt = 0;

    /** Reading 30 days of Android's usage events takes a while: done at most every 15 minutes. */
    static synchronized java.util.Map<String, Long> usage(Context c) {
        if (usageCache != null && System.currentTimeMillis() - usageAt < 15 * 60000L) return usageCache;
        usageCache = usageNow(c);
        usageAt = System.currentTimeMillis();
        return usageCache;
    }

    static java.util.Map<String, Long> usageNow(Context c) {
        java.util.Map<String, Long> m = new java.util.HashMap<>();
        try {
            android.app.AppOpsManager ao = (android.app.AppOpsManager) c.getSystemService(Context.APP_OPS_SERVICE);
            if (ao.unsafeCheckOpNoThrow(android.app.AppOpsManager.OPSTR_GET_USAGE_STATS, android.os.Process.myUid(), c.getPackageName()) != android.app.AppOpsManager.MODE_ALLOWED) {
                if (!useRoot(c)) return m;
                su("appops set " + c.getPackageName() + " GET_USAGE_STATS allow");
            }
            android.app.usage.UsageStatsManager um = (android.app.usage.UsageStatsManager) c.getSystemService(Context.USAGE_STATS_SERVICE);
            long now = System.currentTimeMillis(), from = now - 30L * 86400000L;
            for (java.util.Map.Entry<String, android.app.usage.UsageStats> e : um.queryAndAggregateUsageStats(from, now).entrySet())
                if (e.getKey().startsWith("com.agolden")) m.put(e.getKey(), e.getValue().getTotalTimeInForeground() / 60000L);
            android.app.usage.UsageEvents ev = um.queryEvents(from, now);
            android.app.usage.UsageEvents.Event x = new android.app.usage.UsageEvents.Event();
            String last = "";
            while (ev.hasNextEvent()) {
                ev.getNextEvent(x);
                if (x.getEventType() != android.app.usage.UsageEvents.Event.ACTIVITY_RESUMED) continue;
                String p = x.getPackageName();
                if (!p.equals(last) && p.startsWith("com.agolden")) m.merge(p, 5L, Long::sum);
                last = p;
            }
        } catch (Throwable t) { /* no usage access: the list keeps its normal order */ }
        return m;
    }

    private static final ExecutorService SIDE = Executors.newCachedThreadPool();

    static JSONObject status(Context c, boolean fresh) throws Exception {
        boolean missing = false;        // an app just added to the list that GitHub hasn't been asked about yet
        JSONObject known = latestCache(c);
        for (String[] a : apps(c)) if (!known.has(a[0])) missing = true;
        // GitHub, the usage numbers and the running check at the same time instead of one after the other
        java.util.concurrent.Future<java.util.Map<String, Long>> useF = SIDE.submit(() -> usage(c));
        java.util.concurrent.Future<List<String>> runF = SIDE.submit(() -> running(c));
        if (fresh || (prefs(c).getBoolean("notify", false) && (missing || System.currentTimeMillis() - prefs(c).getLong("checkedAt", 0) > CHECK_EVERY))) fetchLatest(c, fresh);
        JSONObject latest = latestCache(c);
        JSONArray apps = new JSONArray();
        java.util.Map<String, Long> use;
        List<String> run;
        try { use = useF.get(20, TimeUnit.SECONDS); } catch (Exception e) { use = new java.util.HashMap<>(); }
        try { run = runF.get(10, TimeUnit.SECONDS); } catch (Exception e) { run = new ArrayList<>(); }
        for (String[] a : apps(c)) {
            String v = installedVersion(c, a[5]);
            JSONObject l = latest.optJSONObject(a[0]);
            String newest = l == null ? "" : l.optString("version");
            apps.put(new JSONObject().put("key", a[0]).put("name", a[1]).put("icon", a[2]).put("desc", a[3]).put("repo", a[4])
                    .put("platforms", a[7]).put("here", true).put("installed", v != null).put("version", v == null ? "" : v)
                    .put("latest", newest).put("latestError", l == null ? "" : l.optString("error"))
                    .put("selfUpdates", false).put("updatable", v != null && !newest.isEmpty() && cmp(newest, v) > 0)
                    .put("installUrl", "").put("installHint", "")
                    .put("use", use.containsKey(a[5]) ? use.get(a[5]) : 0).put("running", run.contains(a[0])));
        }
        return new JSONObject().put("platform", "android").put("version", BuildConfig.VERSION_NAME).put("hasToken", !BuildConfig.UPDATE_TOKEN.isEmpty())
                .put("notify", prefs(c).getBoolean("notify", false)).put("root", useRoot(c)).put("auto", prefs(c).getBoolean("auto", false)).put("checkedAt", prefs(c).getLong("checkedAt", 0)).put("apps", apps);
    }

    /** Apps installed here that have a newer version out: {name, version} pairs. */
    static List<String[]> updates(Context c) {
        List<String[]> out = new ArrayList<>();
        JSONObject latest = latestCache(c);
        for (String[] a : apps(c)) {
            String v = installedVersion(c, a[5]);
            JSONObject l = latest.optJSONObject(a[0]);
            if (v == null || l == null || l.optString("version").isEmpty()) continue;
            if (cmp(l.optString("version"), v) > 0) out.add(new String[]{a[0], a[1], l.optString("version")});
        }
        return out;
    }
}
