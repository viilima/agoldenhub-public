package com.agolden.flipfuse;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.UserManager;

/** Rings the timers and alarms through Android, so they ring when the app is in the background, closed or the screen is off
 *  (the page sends them with the `alarms` call). Also the alarm notification (Dismiss) and the full-screen flash. */
public class AlarmReceiver extends BroadcastReceiver {
    private static final String FIRE = ".TIMER_FIRE";
    private static final String DISMISS = ".TIMER_DISMISS";
    private static final String CHANNEL = "timer_alarm";
    private static final String CHANNEL_VIBE = "timer_alarm_vibrate";
    private static final int NOTIF_ID = 1001;

    /* After a restart, until the phone is unlocked for the first time, the app's normal storage can't be read (direct
       boot). The times to ring (and the vibrate-only setting) are also kept in device-protected storage for then. */
    static SharedPreferences bootPrefs(Context c) {
        return c.createDeviceProtectedStorageContext().getSharedPreferences("ff", Context.MODE_PRIVATE);
    }

    static boolean unlocked(Context c) {
        UserManager um = (UserManager) c.getSystemService(Context.USER_SERVICE);
        return um == null || um.isUserUnlocked();
    }

    /** The app's settings, or before the first unlock the copy in device-protected storage. */
    static SharedPreferences prefs(Context c) {
        return unlocked(c) ? c.getSharedPreferences("ff", Context.MODE_PRIVATE) : bootPrefs(c);
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        String a = intent.getAction();
        if (a == null) return;
        if (a.endsWith(FIRE)) {
            try { TimerWidget.update(c); } catch (Exception ignored) { }   // the finished timer drops off the widget
            // If the app is open on screen, the page rings the alarm itself.
            if (MainActivity.visible) return;
            showAlarm(c, intent.getStringExtra("label"));
        } else if (a.endsWith(DISMISS)) {
            cancelNotification(c);
            // End the finished timer(s) too. If the app's page isn't running, remember it for next launch
            // (the page asks with takeDismiss) and close the bubble now.
            long now = System.currentTimeMillis();
            if (!MainActivity.dismissDone(now)) {
                prefs(c).edit().putLong("dismissAt", now).apply();
                c.stopService(new Intent(c, BubbleService.class));
            }
        }
    }

    private static int immutable() {
        return PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
    }

    /** The single alarm older versions used: only cancelled now, so an update leaves none behind. */
    private static PendingIntent firePI(Context c) {
        Intent i = new Intent(c, AlarmReceiver.class).setAction(c.getPackageName() + FIRE);
        return PendingIntent.getBroadcast(c, 2, i, immutable());
    }

    private static PendingIntent openPI(Context c) {
        Intent i = new Intent(c, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 0, i, immutable());
    }

    private static PendingIntent firePI(Context c, int slot, String label) {
        Intent i = new Intent(c, AlarmReceiver.class).setAction(c.getPackageName() + FIRE).putExtra("label", label);
        return PendingIntent.getBroadcast(c, 100 + slot, i, immutable());
    }

    /** One system alarm per running timer (the 30 soonest). Replaces whatever was scheduled before. */
    static void scheduleMany(Context c, long[] at, String[] labels) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        SharedPreferences sp = bootPrefs(c);                    // readable before the first unlock too
        int old = sp.getInt("alarmN", 30);
        am.cancel(firePI(c));                                   // the single alarm used by older versions
        for (int i = 0; i < Math.max(old, 1); i++) am.cancel(firePI(c, i, null));
        Integer[] order = new Integer[at.length];                 // soonest first, so the 30 kept are the next 30
        for (int i = 0; i < order.length; i++) order[i] = i;
        java.util.Arrays.sort(order, (x, y) -> Long.compare(at[x], at[y]));
        int n = Math.min(at.length, 30);
        boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
        for (int k = 0; k < n; k++) {
            int i = order[k];
            PendingIntent pi = firePI(c, k, labels[i]);
            if (exact) am.setAlarmClock(new AlarmManager.AlarmClockInfo(at[i], openPI(c)), pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at[i], pi);
        }
        sp.edit().putInt("alarmN", n).apply();
    }

    private static Uri alarmSound() {
        Uri u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (u == null) u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        return u;
    }

    /** The custom alarm sound's tag ("" when the system alarm sound is used). */
    private static String customTag(Context c) {
        if (!unlocked(c)) return "";                    // your sound file can't be read before the first unlock
        String t = c.getSharedPreferences("ff", Context.MODE_PRIVATE).getString("alarmSoundTag", "");
        if (t.isEmpty() || !new java.io.File(c.getFilesDir(), SoundProvider.FILE).exists()) return "";
        return t;
    }

    /** Android can't change a channel's sound, so each picked sound gets its own channel (older ones are removed). */
    private static String soundChannel(Context c) {
        String t = customTag(c);
        return t.isEmpty() ? CHANNEL : CHANNEL + "_c" + t;
    }

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        String custom = soundChannel(c);
        if (unlocked(c)) for (NotificationChannel old : nm.getNotificationChannels()) {
            if (old.getId().startsWith(CHANNEL + "_c") && !old.getId().equals(custom)) nm.deleteNotificationChannel(old.getId());
        }
        if (!custom.equals(CHANNEL) && nm.getNotificationChannel(custom) == null) {
            NotificationChannel ch = new NotificationChannel(custom, "Timer alarm (your sound)", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Rings with the alarm sound you picked in aGoldenTimer.");
            ch.setSound(SoundProvider.uri(c, customTag(c)), new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build());
            ch.enableVibration(true);
            ch.setVibrationPattern(new long[]{0, 500, 300, 500, 300, 800});
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        }
        if (nm.getNotificationChannel(CHANNEL) != null && nm.getNotificationChannel(CHANNEL_VIBE) != null) return;
        if (nm.getNotificationChannel(CHANNEL) == null) {
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Timer alarm", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Rings when the random timer goes off.");
        ch.setSound(alarmSound(), new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build());
        ch.enableVibration(true);
        ch.setVibrationPattern(new long[]{0, 500, 300, 500, 300, 800});
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
        }

        // Vibrate-only version: no sound, a long buzzing pattern (about 30 s).
        if (nm.getNotificationChannel(CHANNEL_VIBE) == null) {
            NotificationChannel v = new NotificationChannel(CHANNEL_VIBE, "Timer alarm (vibrate only)",
                    NotificationManager.IMPORTANCE_HIGH);
            v.setDescription("Buzzes without sound when the random timer goes off.");
            v.setSound(null, null);
            v.enableVibration(true);
            v.setVibrationPattern(vibePattern());
            v.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(v);
        }
    }

    private static long[] vibePattern() {
        long[] p = new long[61];
        p[0] = 0;
        for (int i = 1; i < p.length; i += 2) { p[i] = 600; p[i + 1] = 400; }
        return p;
    }

    private static boolean vibrateOnly(Context c) {
        return prefs(c).getBoolean("vibrateOnly", false);
    }

    @SuppressWarnings("deprecation")
    static void showAlarm(Context c, String label) {
        if (Build.VERSION.SDK_INT >= 33
                && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        ensureChannel(c);
        Intent di = new Intent(c, AlarmReceiver.class).setAction(c.getPackageName() + DISMISS);
        PendingIntent dismiss = PendingIntent.getBroadcast(c, 1, di, immutable());
        PendingIntent open = openPI(c);

        boolean vibe = vibrateOnly(c);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(c, vibe ? CHANNEL_VIBE : soundChannel(c))
                : new Notification.Builder(c);
        b.setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("Time!")
                .setContentText((label != null && !label.isEmpty() ? label + " is done." : "Your aGoldenTimer timer went off.") + " Tap to open.")
                .setCategory(Notification.CATEGORY_ALARM)
                .setPriority(Notification.PRIORITY_MAX)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setContentIntent(open)
                .setFullScreenIntent(open, true)
                .setDeleteIntent(dismiss)
                .setAutoCancel(true)
                .addAction(0, "Dismiss", dismiss);
        if (Build.VERSION.SDK_INT < 26) {
            if (!vibe) b.setSound(customTag(c).isEmpty() ? alarmSound() : SoundProvider.uri(c, customTag(c)), AudioManager.STREAM_ALARM);
            b.setVibrate(vibe ? vibePattern() : new long[]{0, 500, 300, 500, 300, 800});
        }
        Notification n = b.build();
        if (!vibe) n.flags |= Notification.FLAG_INSISTENT;   // keep ringing until dismissed
        nm.notify(NOTIF_ID, n);
        flashScreen(c);
    }

    /** Opens the app on top of whatever is on screen so the whole screen flashes. Android only lets an app do that
     *  from the background when it may draw over other apps (the floating bubble already asks for that). */
    static void flashScreen(Context c) {
        if (!unlocked(c)) return;                        // the app itself can't open before the first unlock
        if (!c.getSharedPreferences("ff", Context.MODE_PRIVATE).getBoolean("flash", false)) return;
        if (Build.VERSION.SDK_INT >= 23 && !android.provider.Settings.canDrawOverlays(c)) return;
        try {
            c.startActivity(new Intent(c, MainActivity.class)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
                    .putExtra("ring", true));
        } catch (Exception ignored) { }
    }

    /** False when Android won't show the alarm notification (permission denied on Android 13+, or notifications
     *  turned off for the app), so alarms can't ring while the app is closed. */
    static boolean notificationsAllowed(Context c) {
        if (Build.VERSION.SDK_INT >= 33
                && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        return nm == null || nm.areNotificationsEnabled();
    }

    static void cancelNotification(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(NOTIF_ID);
    }
}
