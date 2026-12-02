package com.agolden.flipfuse;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The screen (assets/index.html, the same page as the Windows and Linux apps) plus the Android side of its settings:
 * the HUBA calls (apps/golden-timer/svelte-app/docs/host-bridge.md), the Back key, the phone's bar colours, the sound
 * file picker, and showing over the lock screen while an alarm rings.
 */
public class MainActivity extends Activity {
    private static final int PICK_SOUND = 42;
    private static final int ASK_NOTIFICATIONS = 7;
    private static final String PAGE = "file:///android_asset/index.html";

    /** true while the app is on screen: the page rings itself then, so AlarmReceiver stays quiet */
    static volatile boolean visible;
    // the timer the page shows (the timerState call), read by the floating bubble
    static volatile String timerState = "idle";
    static volatile long timerEnd, timerRemain;
    static volatile boolean timerHidden;
    static volatile String timerId = "";
    private static WeakReference<MainActivity> instance;

    private WebView web;
    private volatile String pageUrl = "";
    private boolean ready;
    private final ArrayList<String> waiting = new ArrayList<>();
    // one thread: the page's calls (timerState, alarms…) must be handled in the order it sent them
    private final ExecutorService bg = Executors.newSingleThreadExecutor();
    private ValueCallback<Uri[]> pending;
    private volatile boolean awakeRunning;
    private volatile boolean notifSettingsOpen;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        overLockScreen(getIntent());
        web = new WebView(this);
        web.setBackgroundColor(0xFF000000);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);      // the page rings without a tap
        web.addJavascriptInterface(new Danger(this, web), "AGDanger");      // Settings → Danger zone (reset / uninstall)
        web.addJavascriptInterface(new Bridge(), "HUBA");
        // the page says which theme is on (Dark, Light, AMOLED) and its background colour: the phone's bars match it
        web.addJavascriptInterface(new Object() {
            @JavascriptInterface public void theme(String t) { runOnUiThread(() -> agBars(t)); }
        }, "agAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if ("file".equals(r.getUrl().getScheme())) return false;
                openLink(r.getUrl().toString());
                return true;
            }
            @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap icon) {
                pageUrl = url == null ? "" : url;
            }
            @Override public void onPageFinished(WebView v, String url) {
                ready = true;
                for (String c : waiting) web.evaluateJavascript(c, null);
                waiting.clear();
            }
        });
        // the page's "Choose sound" buttons (<input type="file" accept="audio/*">) open the phone's file picker
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (pending != null) pending.onReceiveValue(null);
                pending = cb;
                String[] types = params.getAcceptTypes();
                String type = types != null && types.length > 0 && types[0].contains("/") ? types[0] : "audio/*";
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type);
                try {
                    startActivityForResult(Intent.createChooser(i, "Choose a sound"), PICK_SOUND);
                } catch (Exception e) {
                    pending = null;
                    return false;
                }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl(PAGE);

        instance = new WeakReference<>(this);
        AlarmReceiver.ensureChannel(this);
        // the copy read when an alarm rings after a restart, before the phone is first unlocked
        AlarmReceiver.bootPrefs(this).edit().putBoolean("vibrateOnly", prefs().getBoolean("vibrateOnly", false)).apply();
        // keep the screen on from the start when a timer is already running (the page confirms with its next alarms call)
        awakeRunning = KeepService.next(this)[0] > 0;
        applyAwake();
        askNotificationPermission();
    }

    @Override
    protected void onStart() {
        super.onStart();
        stopService(new Intent(this, BubbleService.class));   // the app is on screen: no bubble
    }

    @Override
    protected void onResume() {
        super.onResume();
        visible = true;
        AlarmReceiver.cancelNotification(this);   // the page takes over ringing while it's on screen
        if (notifSettingsOpen) {                  // back from Android's notification settings
            notifSettingsOpen = false;
            js("window.ffNotifCheck&&window.ffNotifCheck()");
        }
    }

    @Override
    protected void onPause() {
        visible = false;
        super.onPause();
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (!"ringing".equals(timerState)) leaveLockScreen();
        maybeStartBubble();
    }

    @Override
    protected void onDestroy() {
        if (instance != null && instance.get() == this) instance = null;
        bg.shutdown();
        super.onDestroy();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        overLockScreen(intent);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == PICK_SOUND && pending != null) {
            pending.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            pending = null;
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == ASK_NOTIFICATIONS) js("window.ffNotifCheck&&window.ffNotifCheck()");
    }

    @Override
    public void onBackPressed() {
        // Back, the same in every aGolden app: close the inner screen that's open, otherwise go to the first tab,
        // otherwise leave the app (it keeps running in the background, like Home, so a running timer isn't lost)
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("(function(){try{return !!(window.agBack&&window.agBack());}catch(e){return false;}})()", v -> {
            if (!"true".equals(v)) { try { moveTaskToBack(true); } catch (Exception e) { finish(); } }
        });
    }

    /* ------------------------------------------------------------ calling the page */

    /** Runs code in the page on the UI thread; until the page has loaded it waits (an answer to a call never does). */
    private void js(String code) {
        runOnUiThread(() -> {
            if (web == null || isDestroyed()) return;
            if (ready || code.startsWith("window.hubDone(")) web.evaluateJavascript(code, null);
            else waiting.add(code);
        });
    }

    /** The open screen, or null when the app's page isn't running. */
    private static MainActivity alive() {
        MainActivity a = instance != null ? instance.get() : null;
        return a == null || a.web == null || a.isFinishing() || a.isDestroyed() ? null : a;
    }

    /** The alarm notification's Dismiss: asks the page to end every timer due up to `upTo` (epoch ms). False when
     *  the page isn't running (AlarmReceiver then keeps the time for takeDismiss). */
    static boolean dismissDone(long upTo) {
        MainActivity a = alive();
        if (a == null) return false;
        a.js("window.ffDismissDone&&window.ffDismissDone(" + upTo + ")");
        return true;
    }

    /** A tap on the floating bubble: asks the page to stop the timer it shows. False when the page isn't running. */
    static boolean stopFromBubble(String id) {
        MainActivity a = alive();
        if (a == null) return false;
        a.js("window.ffStopFromBubble&&window.ffStopFromBubble(" + JSONObject.quote(id == null ? "" : id) + ")");
        return true;
    }

    /* ------------------------------------------------------------ the page's calls (HUBA) */

    private class Bridge {
        @JavascriptInterface
        public void call(String name, String args, int id) {
            // read now, on the bridge thread: the page that made the call, not one loaded later
            final boolean own = ownPage();
            if (bg.isShutdown()) return;          // the screen is closing: nobody is waiting for the answer
            bg.execute(() -> {
                boolean ok = true;
                String out;
                try {
                    if (!own) throw new Exception("Only the app's own page can do this.");
                    JSONObject r = handle(name == null ? "" : name, new JSONObject(args == null || args.isEmpty() ? "{}" : args));
                    out = r == null ? "{}" : r.toString();
                } catch (Exception e) {
                    ok = false;
                    out = "{\"error\":" + JSONObject.quote(e.getMessage() == null ? "Something went wrong." : e.getMessage()) + "}";
                }
                js("window.hubDone(" + id + "," + ok + "," + JSONObject.quote(out) + ")");
            });
        }
    }

    /** The app's own page (assets/index.html): links elsewhere open in the browser, so nothing else should be here. */
    private boolean ownPage() {
        return pageUrl.isEmpty() || pageUrl.startsWith("file:///android_asset/");
    }

    private JSONObject handle(String name, JSONObject a) throws Exception {
        switch (name) {
            case "info":
                return new JSONObject().put("platform", "android").put("version", versionName())
                        .put("can", new JSONArray().put("nativeAlarms").put("keepAwake").put("watchdog")
                                .put("bubble").put("vibrateOnly").put("notifications"));
            case "alarms":
                setAlarms(a.optJSONArray("list"));
                return new JSONObject();
            case "timerState":
                setTimerState(a);
                return new JSONObject();
            case "alarmSound":
                setAlarmSound(a.optString("data", ""));
                return new JSONObject();
            case "flash":
                prefs().edit().putBoolean("flash", a.optBoolean("on")).apply();
                return new JSONObject();
            case "keepAwake":
                if (a.has("on")) { prefs().edit().putBoolean("keepAwake", a.optBoolean("on")).apply(); applyAwake(); }
                return on(prefs().getBoolean("keepAwake", false));
            case "watchdog":
                if (a.has("on")) { prefs().edit().putBoolean("watchdog", a.optBoolean("on")).apply(); KeepService.sync(this); }
                return on(KeepService.wanted(this));
            case "bubble":
                if (a.has("on")) {
                    boolean want = a.optBoolean("on");
                    prefs().edit().putBoolean("bubble", want).apply();
                    if (want && !canOverlay()) runOnUiThread(this::askOverlay);
                }
                return on(prefs().getBoolean("bubble", false) && canOverlay());
            case "vibrateOnly":
                if (a.has("on")) {
                    boolean v = a.optBoolean("on");
                    prefs().edit().putBoolean("vibrateOnly", v).apply();
                    AlarmReceiver.bootPrefs(this).edit().putBoolean("vibrateOnly", v).apply();
                }
                return on(prefs().getBoolean("vibrateOnly", false));
            case "notifications":
                if (a.optBoolean("open")) runOnUiThread(this::openNotificationSettings);
                return new JSONObject().put("allowed", AlarmReceiver.notificationsAllowed(this));
            case "takeDismiss":
                return new JSONObject().put("at", takeDismiss());
        }
        throw new Exception("Not found");
    }

    private static JSONObject on(boolean v) throws Exception { return new JSONObject().put("on", v); }

    /** Every running timer and upcoming alarm ({at: epoch ms, label, secret, alarm}). Alarms at a set time ("alarm")
     *  only become system alarms: the widget, the watchdog and keep-awake only look at the timers. */
    private void setAlarms(JSONArray list) throws Exception {
        JSONArray all = list == null ? new JSONArray() : list, timers = new JSONArray();
        long[] at = new long[all.length()];
        String[] labels = new String[all.length()];
        for (int i = 0; i < all.length(); i++) {
            JSONObject o = all.getJSONObject(i);
            at[i] = o.getLong("at");
            labels[i] = o.optString("label", "");
            if (!o.optBoolean("alarm")) timers.put(o);
        }
        AlarmReceiver.scheduleMany(this, at, labels);
        TimerWidget.save(this, timers.toString(), all.toString());
        KeepService.sync(this);
        awakeRunning = timers.length() > 0;
        applyAwake();
        if (at.length > 0) runOnUiThread(this::askNotificationPermission);
    }

    /** The timer the bubble shows: state, end (epoch ms) or time left (ms), secret mode, which timer. */
    private void setTimerState(JSONObject a) {
        String st = a.optString("state", "idle");
        if ("ringing".equals(timerState) && !"ringing".equals(st)) runOnUiThread(this::leaveLockScreen);
        timerId = a.optString("id", "");
        timerEnd = a.optLong("end", timerEnd);
        timerRemain = a.optLong("remain", timerRemain);
        timerHidden = a.optBoolean("hidden");
        timerState = st;
    }

    /** The sound the system alarm plays (a data: URL), or "" for Android's own alarm sound. Each sound gets its own
     *  notification channel (AlarmReceiver.ensureChannel), named by a tag of its bytes. */
    private void setAlarmSound(String dataUrl) throws Exception {
        File f = new File(getFilesDir(), SoundProvider.FILE);
        SharedPreferences sp = prefs();
        if (dataUrl.isEmpty() || !dataUrl.contains(",")) {
            f.delete();
            sp.edit().remove("alarmSoundTag").apply();
        } else {
            byte[] data = android.util.Base64.decode(dataUrl.substring(dataUrl.indexOf(',') + 1), android.util.Base64.DEFAULT);
            String tag = Integer.toHexString(java.util.Arrays.hashCode(data));
            if (tag.equals(sp.getString("alarmSoundTag", "")) && f.exists()) return;
            try (FileOutputStream o = new FileOutputStream(f)) { o.write(data); }
            sp.edit().putString("alarmSoundTag", tag).apply();
        }
        AlarmReceiver.ensureChannel(this);
    }

    /** When Dismiss was pressed while the app was closed: that moment (epoch ms), once; otherwise 0. */
    private long takeDismiss() {
        SharedPreferences boot = AlarmReceiver.bootPrefs(this);   // dismissed before the first unlock
        long t = Math.max(prefs().getLong("dismissAt", 0), boot.getLong("dismissAt", 0));
        if (t > 0) { prefs().edit().remove("dismissAt").apply(); boot.edit().remove("dismissAt").apply(); }
        return t;
    }

    /* ------------------------------------------------------------ settings the calls use */

    private SharedPreferences prefs() {
        return getSharedPreferences("ff", MODE_PRIVATE);
    }

    private String versionName() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "";
        }
    }

    /** Keep the screen on while a timer is running, when Settings → Keep awake is on. */
    private void applyAwake() {
        final boolean on = awakeRunning && prefs().getBoolean("keepAwake", false);
        runOnUiThread(() -> {
            if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
    }

    private boolean canOverlay() {
        return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(this);
    }

    private void askOverlay() {
        if (isFinishing()) return;
        new AlertDialog.Builder(this)
                .setTitle("Allow the floating bubble")
                .setMessage("Android needs your OK to show the timer bubble over other apps. "
                        + "Turn on \"Allow display over other apps\" for aGoldenTimer, then come back.")
                .setPositiveButton("Open settings", (d, w) -> {
                    try {
                        startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
                    } catch (Exception e) { toast("Android's settings didn't open."); }
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    /** Leaving the app with a timer on: the floating bubble shows it (when it's on and allowed). */
    private void maybeStartBubble() {
        String st = timerState;
        boolean active = "running".equals(st) || "paused".equals(st) || "ringing".equals(st);
        if (!active || !prefs().getBoolean("bubble", false) || !canOverlay()) return;
        Intent i = new Intent(this, BubbleService.class);
        try {
            if (Build.VERSION.SDK_INT >= 26) startForegroundService(i); else startService(i);
        } catch (Exception ignored) { }
    }

    private void askNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, ASK_NOTIFICATIONS);
        }
    }

    private void openNotificationSettings() {
        try {
            if (Build.VERSION.SDK_INT >= 26) startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
            else startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
            notifSettingsOpen = true;
        } catch (Exception e) { toast("Android's notification settings didn't open."); }
    }

    private void toast(String m) { runOnUiThread(() -> Toast.makeText(this, m, Toast.LENGTH_LONG).show()); }

    private void openLink(String url) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) { toast("Nothing on this phone can open that link."); }
    }

    /* ------------------------------------------------------------ over the lock screen while an alarm rings */

    /** When the alarm opens this screen (AlarmReceiver.flashScreen): show it over the lock screen and wake the display. */
    @SuppressWarnings("deprecation")
    private void overLockScreen(Intent i) {
        if (i == null || !i.getBooleanExtra("ring", false)) return;
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
    }

    /** Once the alarm is dealt with, the app goes back behind the lock screen like any other app. */
    @SuppressWarnings("deprecation")
    private void leaveLockScreen() {
        if (getIntent() != null) getIntent().removeExtra("ring");
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(false);
            setTurnScreenOn(false);
        } else {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
    }

    /** The phone's status and navigation bars take the page's background ("dark|rgb(20, 22, 26)"), with dark icons in Light. */
    @SuppressWarnings("deprecation")
    private void agBars(String s) {
        try {
            String t = s == null ? "" : s.split("\\|")[0];
            int c = 0xFF000000;
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("(\\d+)\\D+(\\d+)\\D+(\\d+)").matcher(s == null ? "" : s);
            if (m.find()) c = 0xFF000000 | (Integer.parseInt(m.group(1)) << 16) | (Integer.parseInt(m.group(2)) << 8) | Integer.parseInt(m.group(3));
            else if ("light".equals(t)) c = 0xFFF3F4F6;
            android.view.Window w = getWindow();
            w.setStatusBarColor(c);
            w.setNavigationBarColor(c);
            if (web != null) web.setBackgroundColor(c);
            android.view.View d = w.getDecorView();
            int f = d.getSystemUiVisibility(), lightBits = android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            d.setSystemUiVisibility("light".equals(t) ? (f | lightBits) : (f & ~lightBits));
        } catch (Exception ignored) {}
    }
}
