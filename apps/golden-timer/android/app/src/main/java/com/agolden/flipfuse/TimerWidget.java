package com.agolden.flipfuse;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/** Home-screen widget: the timer that ends next, counting down live, plus how many others are running. */
public class TimerWidget extends AppWidgetProvider {

    /** Remember the running timers (from the page) and redraw every widget. "scheduled" also has the alarms at a set
     *  time, so they can be set again after a restart. */
    static void save(Context c, String timersJson, String allJson) {
        c.getSharedPreferences("ff", Context.MODE_PRIVATE).edit()
                .putString("widgetTimers", timersJson).putString("scheduled", allJson).apply();
        AlarmReceiver.bootPrefs(c).edit()                      // a copy for after a restart, before the first unlock
                .putString("widgetTimers", timersJson).putString("scheduled", allJson).apply();
        update(c);
    }

    static void update(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, TimerWidget.class));
        if (ids == null || ids.length == 0) return;
        RemoteViews v = build(c);
        for (int id : ids) m.updateAppWidget(id, v);
    }

    private static RemoteViews build(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_timer);
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(c, 7, open,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        long now = System.currentTimeMillis();
        JSONObject next = null;
        int running = 0;
        try {
            JSONArray a = new JSONArray(AlarmReceiver.prefs(c).getString("widgetTimers", "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                if (o.optLong("at") <= now) continue;
                running++;
                if (next == null || o.optLong("at") < next.optLong("at")) next = o;
            }
        } catch (Exception ignored) { }
        if (next == null) {
            v.setTextViewText(R.id.w_label, "aGoldenTimer");
            v.setViewVisibility(R.id.w_chrono, View.GONE);
            v.setViewVisibility(R.id.w_idle, View.VISIBLE);
            v.setTextViewText(R.id.w_more, "Tap to open");
            return v;
        }
        String label = next.optString("label", "Timer");
        v.setTextViewText(R.id.w_label, label.isEmpty() ? "Timer" : label);
        v.setViewVisibility(R.id.w_idle, View.GONE);
        if (next.optBoolean("secret")) {
            // secret mode: don't show how long is left
            v.setViewVisibility(R.id.w_chrono, View.GONE);
            v.setViewVisibility(R.id.w_idle, View.VISIBLE);
            v.setTextViewText(R.id.w_idle, "Running… 🤫");
        } else {
            v.setViewVisibility(R.id.w_chrono, View.VISIBLE);
            long base = SystemClock.elapsedRealtime() + (next.optLong("at") - now);
            v.setChronometer(R.id.w_chrono, base, null, true);
            v.setChronometerCountDown(R.id.w_chrono, true);
        }
        v.setTextViewText(R.id.w_more, running > 1 ? "+" + (running - 1) + " more running" : "Tap to open");
        return v;
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        RemoteViews v = build(c);
        for (int id : ids) m.updateAppWidget(id, v);
    }
}
