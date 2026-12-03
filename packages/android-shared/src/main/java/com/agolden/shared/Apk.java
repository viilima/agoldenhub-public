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
import java.util.function.IntConsumer;

/* Installing a downloaded APK through Android's PackageInstaller, as aGoldenHub installs apps and an app updates itself:
 *   int id = Apk.session(pi, pkg);  PackageInstaller.Session s = pi.openSession(id);
 *   Apk.write(s, in, size, total, pct -> …);  Apk.commit(context, s, id, new Intent(action)…);
 * and Android's answer arrives at the receiver registered with Apk.listen(context, receiver, action). */
public final class Apk {
    private Apk() { }

    /** Copies `in` to `out`, telling `pct` (may be null) each new whole percent of `total` (0 throughout when unknown). */
    public static void copy(InputStream in, OutputStream out, long total, IntConsumer pct) throws IOException {
        byte[] buf = new byte[65536];
        long done = 0;
        int n, last = -1;
        while ((n = in.read(buf)) != -1) {
            out.write(buf, 0, n);
            done += n;
            int p = total > 0 ? (int) (done * 100 / total) : 0;
            if (p != last && pct != null) { last = p; pct.accept(p); }
        }
    }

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
