package com.agolden.shared;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.os.Build;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.security.MessageDigest;
import java.util.function.IntConsumer;

/* Installing a downloaded APK through Android's PackageInstaller, as aGoldenHub installs apps and an app updates itself:
 *   int id = Apk.session(pi, pkg);  PackageInstaller.Session s = pi.openSession(id);
 *   Apk.write(s, in, size, total, pct -> …);  Apk.commit(context, s, id, new Intent(action)…);
 * and Android's answer arrives at the receiver registered with Apk.listen(context, receiver, action). */
public final class Apk {
    private Apk() { }

    /** More arrived than the release lists for the file: nothing past that was written. */
    public static final class TooBig extends Exception { }

    /** What a check is given once the whole file is written: how many bytes arrived and their SHA-256. */
    public interface Check { void verify(long bytes, byte[] sha256) throws Exception; }

    /** Copies `in` to `out`, telling `pct` (may be null) each new whole percent of `total` (0 throughout when unknown). */
    public static void copy(InputStream in, OutputStream out, long total, IntConsumer pct) throws IOException {
        try { copy(in, out, total, 0, null, pct); } catch (TooBig e) { throw new IllegalStateException(e); }   // no limit: never
    }

    /** The same with a `limit` (more than that many bytes: TooBig, when limit > 0) and a digest (may be null) that gets
     *  every byte. Returns how many bytes were copied. */
    public static long copy(InputStream in, OutputStream out, long total, long limit, MessageDigest md, IntConsumer pct) throws IOException, TooBig {
        byte[] buf = new byte[65536];
        long done = 0;
        int n, last = -1;
        while ((n = in.read(buf)) != -1) {
            if (limit > 0 && done + n > limit) throw new TooBig();
            out.write(buf, 0, n);
            if (md != null) md.update(buf, 0, n);
            done += n;
            int p = total > 0 ? (int) (done * 100 / total) : 0;
            if (p != last && pct != null) { last = p; pct.accept(p); }
        }
        return done;
    }

    /** A SHA-256 as GitHub lists it once "sha256:" is taken off: 64 lower-case hex digits. */
    public static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x)); return s.toString(); }

    /** A full-install session for `pkg` that, on Android 12+, doesn't ask when Android allows it. */
    public static int session(PackageInstaller pi, String pkg) throws IOException {
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(pkg);
        if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        return pi.createSession(params);
    }

    /** Writes the APK from `in` (closed afterwards) into the session as base.apk; `size` as Android's openWrite takes it
     *  (-1: unknown), `total` for the percentages. */
    public static void write(PackageInstaller.Session s, InputStream in, long size, long total, IntConsumer pct) throws IOException {
        try (InputStream i = in; OutputStream out = s.openWrite("base.apk", 0, size)) {
            copy(i, out, total, pct);
            s.fsync(out);
        }
    }

    /** Writes exactly the file the release lists: at most `size` bytes (more: TooBig), then `check` gets the count and
     *  the SHA-256 before the session is synced; `in` is closed afterwards. */
    public static void writeChecked(PackageInstaller.Session s, InputStream in, long size, IntConsumer pct, Check check) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream i = in; OutputStream out = s.openWrite("base.apk", 0, size)) {
            long done = copy(i, out, size, size, md, pct);
            check.verify(done, md.digest());
            s.fsync(out);
        }
    }

    /** Commits the session; Android sends its answer to `result` (a broadcast for the receiver Apk.listen registered). */
    public static void commit(Context c, PackageInstaller.Session s, int id, Intent result) throws IOException {
        PendingIntent sender = PendingIntent.getBroadcast(c, id, result,
            PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
        s.commit(sender.getIntentSender());
        s.close();
    }

    /** Registers the receiver of install answers, for this app only. */
    public static void listen(Context c, BroadcastReceiver r, String action) {
        IntentFilter f = new IntentFilter(action);
        if (Build.VERSION.SDK_INT >= 33) c.registerReceiver(r, f, Context.RECEIVER_NOT_EXPORTED);
        else c.registerReceiver(r, f);
    }

    /** Android's answer means the installed copy was signed with another key. */
    public static boolean wrongKey(String why) {
        return why.contains("signatures") || why.contains("INSTALL_FAILED_UPDATE_INCOMPATIBLE");
    }
}
