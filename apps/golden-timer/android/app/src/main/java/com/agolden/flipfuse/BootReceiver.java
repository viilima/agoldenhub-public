package com.agolden.flipfuse;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * After the phone restarts (or aGoldenHub updates the app) Android has forgotten every alarm. The running timers are
 * kept in the app's own storage, so they are set again here, and the watchdog brings the app back. This also runs right
 * after a restart, before the phone is unlocked (LOCKED_BOOT_COMPLETED), from a copy in device-protected storage, so
 * alarms ring then too.
 */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        if (i == null) return;
        String action = i.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(action)
                && !Intent.ACTION_LOCKED_BOOT_COMPLETED.equals(action)
                && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            return;
        }
        try {
            // LOCKED_BOOT_COMPLETED comes before the first unlock: then only the copy in device-protected storage can be read
            android.content.SharedPreferences sp = AlarmReceiver.prefs(c);
            JSONArray a = new JSONArray(sp.getString("scheduled", sp.getString("widgetTimers", "[]")));   // timers and alarms
            long now = System.currentTimeMillis();
            List<Long> at = new ArrayList<>();
            List<String> labels = new ArrayList<>();
            for (int k = 0; k < a.length(); k++) {
                JSONObject o = a.getJSONObject(k);
                if (o.optLong("at") > now) { at.add(o.getLong("at")); labels.add(o.optString("label", "")); }
            }
            if (at.isEmpty()) return;
            long[] t = new long[at.size()];
            for (int k = 0; k < t.length; k++) t[k] = at.get(k);
            AlarmReceiver.scheduleMany(c, t, labels.toArray(new String[0]));
            if (AlarmReceiver.unlocked(c) && KeepService.wanted(c) && KeepService.next(c)[0] > 0) {   // only for timers, not alarms at a set time
                Intent s = new Intent(c, KeepService.class).setAction("boot");
                if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(s); else c.startService(s);
            }
        } catch (Exception ignored) { }
    }
}
