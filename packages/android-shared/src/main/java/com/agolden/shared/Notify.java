package com.agolden.shared;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Build;

import java.util.function.Consumer;

/** Notification channels. */
public final class Notify {
    private Notify() { }

    /** Creates channel `id` unless it exists (Android 8+; nothing before). `setup` (may be null) sets the rest
     *  (description, sound, vibration…) before it's created, since Android keeps a channel's settings once made. */
    public static void channel(Context c, String id, CharSequence name, int importance, Consumer<NotificationChannel> setup) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(id) != null) return;
        NotificationChannel ch = new NotificationChannel(id, name, importance);
        if (setup != null) setup.accept(ch);
        nm.createNotificationChannel(ch);
    }
}
