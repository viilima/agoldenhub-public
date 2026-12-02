package com.agolden.hub;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import java.util.ArrayList;
import java.util.List;

/** Wakes up every few hours, asks GitHub for the newest versions and posts a notification when an app has an update. */
public class CheckReceiver extends BroadcastReceiver {
    private static final String CHANNEL = "updates";
    private static final String ACTION_CHECK = "check";

    static void arm(Context c) {
        PendingIntent pi = PendingIntent.getBroadcast(c, 1, new Intent(c, CheckReceiver.class).setAction(ACTION_CHECK),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + Hub.CHECK_EVERY, pi);
    }


    @Override
    public void onReceive(Context c, Intent i) {
        String action = i.getAction();
        if (!ACTION_CHECK.equals(action) && !Intent.ACTION_BOOT_COMPLETED.equals(action)
                && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) return;
        if (!Hub.prefs(c).getBoolean("notify", false) && !Hub.prefs(c).getBoolean("auto", false)) return;   // nothing turned on: no wake-ups, no checks
        arm(c);
        final boolean auto = Hub.useRoot(c) && Hub.prefs(c).getBoolean("auto", false), tellUpdates = !auto && Hub.prefs(c).getBoolean("notify", false);
        // with root and "update automatically" on, a background job downloads and installs the updates (it may take a while)
        if (auto) {
            try {
                c.getSystemService(android.app.job.JobScheduler.class).schedule(new android.app.job.JobInfo.Builder(7, new android.content.ComponentName(c, UpdateJob.class))
                        .setRequiredNetworkType(android.app.job.JobInfo.NETWORK_TYPE_ANY).setOverrideDeadline(15 * 60000L).build());
            } catch (Exception ignored) { }
        }
        final boolean news = false;
        if (!tellUpdates && !news) return;
        final PendingResult done = goAsync();                           // once per wake-up: both checks run in this one thread
        new Thread(() -> {
            try { if (tellUpdates) { Hub.fetchLatest(c); tell(c); } } catch (Exception ignored) { }
            finally { done.finish(); }
        }, "check").start();
    }

    /** "These were updated for you" after a quiet automatic update. */
    static void updated(Context c, List<String> did) {
        if (did.isEmpty()) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CHANNEL) == null)
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "App updates", NotificationManager.IMPORTANCE_DEFAULT));
        String text = String.join(", ", did);
        try {
            nm.notify(2, new Notification.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_stat)
                    .setContentTitle(did.size() == 1 ? "Updated " + did.get(0) : did.size() + " apps were updated")
                    .setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text))
                    .setContentIntent(PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE)).setAutoCancel(true).build());
        } catch (Exception ignored) { }
    }

    /** One notification listing what has an update; each version is announced once. */
    static void tell(Context c) {
        SharedPreferences sp = Hub.prefs(c);
        List<String[]> ups = Hub.updates(c);
        List<String> fresh = new ArrayList<>();
        SharedPreferences.Editor e = sp.edit();
        for (String[] u : ups) {
            if (u[2].equals(sp.getString("told_" + u[0], ""))) continue;
            fresh.add(u[1] + " " + u[2]);
            e.putString("told_" + u[0], u[2]);
        }
        e.apply();
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (ups.isEmpty()) { nm.cancel(1); return; }
        if (fresh.isEmpty()) return;
        if (nm.getNotificationChannel(CHANNEL) == null)
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "App updates", NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent open = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        String text = String.join(", ", fresh);
        try {
            nm.notify(1, new Notification.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_stat)
                    .setContentTitle(ups.size() == 1 ? ups.get(0)[1] + " has an update" : ups.size() + " apps have updates")
                    .setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text + ". Tap to open aGoldenHub."))
                    .setContentIntent(open).setAutoCancel(true).build());
        } catch (Exception ignored) { }
    }
}
