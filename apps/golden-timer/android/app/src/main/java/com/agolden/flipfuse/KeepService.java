package com.agolden.flipfuse;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The watchdog: stays up while a timer is running. If the app is closed (swiped away, or stopped by Android)
 * before the timer is done, it opens the app again, which picks every timer up where it was.
 */
public class KeepService extends Service {
    private static final String CHANNEL = "keep";
    private final Handler h = new Handler(Looper.getMainLooper());

    @Override
    public IBinder onBind(Intent i) { return null; }

    static boolean wanted(Context c) { return c.getSharedPreferences("ff", MODE_PRIVATE).getBoolean("watchdog", false); }

    /** {next end among running timers (0 = none), 1 when one of them is a secret timer}. */
    static long[] next(Context c) {
        long best = 0, secret = 0, now = System.currentTimeMillis();
        try {
            JSONArray a = new JSONArray(c.getSharedPreferences("ff", MODE_PRIVATE).getString("widgetTimers", "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                long at = o.optLong("at");
                if (at <= now) continue;
                if (best == 0 || at < best) best = at;
                if (o.optBoolean("secret")) secret = 1;
            }
        } catch (Exception ignored) { }
        return new long[]{best, secret};
    }

    /** Called whenever the list of running timers changes. */
    static void sync(Context c) {
        Intent i = new Intent(c, KeepService.class);
        try {
            if (wanted(c) && next(c)[0] > 0) { if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i); }
            else c.stopService(i);
        } catch (Exception ignored) { }
    }

    private Notification note() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm != null && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Timer running", NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        long[] n = next(this);
        PendingIntent open = PendingIntent.getActivity(this, 5, new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        b.setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle("Timer running").setContentText("aGoldenTimer reopens by itself if it gets closed")
                .setContentIntent(open).setOngoing(true);
        if (n[0] > 0 && n[1] == 0 && Build.VERSION.SDK_INT >= 24) b.setUsesChronometer(true).setChronometerCountDown(true).setWhen(n[0]);   // never for a secret timer
        return b.build();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(41, note(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else startForeground(41, note());
        } catch (Exception e) { stopSelf(); return START_NOT_STICKY; }
        h.removeCallbacksAndMessages(null);
        long end = next(this)[0];
        if (end == 0 || !wanted(this)) { stopSelf(); return START_NOT_STICKY; }
        h.postDelayed(() -> { if (next(this)[0] == 0) stopSelf(); else onStartCommand(new Intent(), 0, 0); }, end - System.currentTimeMillis() + 1500);
        if (intent == null || "boot".equals(intent.getAction())) reopen("the app was stopped or the phone restarted");
        return START_STICKY;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        if (wanted(this) && next(this)[0] > 0) h.postDelayed(() -> reopen("the app was closed"), 600);
        super.onTaskRemoved(rootIntent);
    }

    private void reopen(String why) {
        if (next(this)[0] == 0) return;
        final Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        boolean overlay = Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(this);
        if (overlay) { try { startActivity(open); return; } catch (Exception ignored) { } }
        // Without "display over other apps", Android only lets root open an app from the background
        new Thread(() -> {
            boolean ok = false;
            try {
                Process p = new ProcessBuilder("su", "-c", "am start -n " + getPackageName() + "/" + MainActivity.class.getName()).redirectErrorStream(true).start();
                p.getOutputStream().close();
                ok = p.waitFor(8, java.util.concurrent.TimeUnit.SECONDS) && p.exitValue() == 0;
                p.destroy();
            } catch (Exception ignored) { }
            if (ok) return;
            try {
                NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
                if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel("keepask") == null)
                    nm.createNotificationChannel(new NotificationChannel("keepask", "Timer closed", NotificationManager.IMPORTANCE_HIGH));
                Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, "keepask") : new Notification.Builder(this);
                nm.notify(42, b.setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle("A timer is still running").setContentText("Tap to open aGoldenTimer again")
                        .setAutoCancel(true).setContentIntent(PendingIntent.getActivity(this, 6, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build());
            } catch (Exception ignored) { }
        }, "keep-reopen").start();
    }

    @Override
    public void onDestroy() {
        h.removeCallbacksAndMessages(null);
        super.onDestroy();
    }
}
