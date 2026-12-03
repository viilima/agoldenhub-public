package com.agolden.flipfuse;

import android.animation.ValueAnimator;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.RelativeSizeSpan;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.TextView;

/** Floating coin bubble that shows the time left while the app is in the background. */
public class BubbleService extends Service {
    private static final String CHANNEL = "bubble";
    private static final int NOTIF_ID = 2002;

    private WindowManager wm;
    private FrameLayout bubble;
    private TextView text;
    private TextView closeTarget;
    private WindowManager.LayoutParams lp;
    private WindowManager.LayoutParams closeLp;
    private boolean closeShown;
    private final Handler h = new Handler(Looper.getMainLooper());
    private ValueAnimator pulse;
    private ValueAnimator snap;
    private int size;
    private String lastText = "";

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            update();
            h.postDelayed(this, 250);
        }
    };

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private int dp(float v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private SharedPreferences prefs() {
        return getSharedPreferences("ff", Context.MODE_PRIVATE);
    }

    @Override
    public void onCreate() {
        super.onCreate();
        startAsForeground();
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        size = dp(64);
        int type = Build.VERSION.SDK_INT >= 26
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;

        // the coin
        bubble = new FrameLayout(this);
        GradientDrawable bg = new GradientDrawable();
        bg.setShape(GradientDrawable.OVAL);
        bg.setColor(0xFFE3B341);
        bg.setStroke(dp(3), 0xFFB8860B);
        bubble.setBackground(bg);
        bubble.setElevation(dp(6));
        text = new TextView(this);
        text.setTextColor(0xFF2B1C03);
        text.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        text.setTextSize(14);
        text.setGravity(Gravity.CENTER);
        text.setIncludeFontPadding(false);
        bubble.addView(text, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT, Gravity.CENTER));

        DisplayMetrics dm = getResources().getDisplayMetrics();
        lp = new WindowManager.LayoutParams(size, size, type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.START;
        lp.x = prefs().getInt("bubbleX", dm.widthPixels - size - dp(4));
        lp.y = prefs().getInt("bubbleY", dp(180));
        keepOnScreen();

        // the ✕ drop target shown while dragging
        closeTarget = new TextView(this);
        closeTarget.setText("✕");
        closeTarget.setTextColor(0xFFFFFFFF);
        closeTarget.setTextSize(22);
        closeTarget.setGravity(Gravity.CENTER);
        GradientDrawable cbg = new GradientDrawable();
        cbg.setShape(GradientDrawable.OVAL);
        cbg.setColor(0xCC14161A);
        cbg.setStroke(dp(2), 0xFFFFFFFF);
        closeTarget.setBackground(cbg);
        closeLp = new WindowManager.LayoutParams(dp(56), dp(56), type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
                PixelFormat.TRANSLUCENT);
        closeLp.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        closeLp.y = dp(56);

        bubble.setOnTouchListener(new View.OnTouchListener() {
            float downX, downY;
            int startX, startY;
            boolean moved;
            final int slop = ViewConfiguration.get(BubbleService.this).getScaledTouchSlop();

            @Override
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getAction()) {
                    case MotionEvent.ACTION_DOWN:
                        if (snap != null) snap.cancel();
                        downX = e.getRawX();
                        downY = e.getRawY();
                        startX = lp.x;
                        startY = lp.y;
                        moved = false;
                        return true;
                    case MotionEvent.ACTION_MOVE: {
                        float dx = e.getRawX() - downX, dy = e.getRawY() - downY;
                        if (!moved && Math.hypot(dx, dy) > slop) {
                            moved = true;
                            showClose(true);
                        }
                        if (moved) {
                            lp.x = startX + Math.round(dx);
                            lp.y = startY + Math.round(dy);
                            safeUpdate(bubble, lp);
                            float s = nearClose() ? 1.25f : 1f;
                            closeTarget.setScaleX(s);
                            closeTarget.setScaleY(s);
                        }
                        return true;
                    }
                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL:
                        if (!moved) {
                            // tap = stop the timer shown; press and hold = open the app
                            if (e.getEventTime() - e.getDownTime() >= ViewConfiguration.getLongPressTimeout()) openApp();
                            else stopShownTimer();
                            return true;
                        }
                        boolean close = nearClose();
                        showClose(false);
                        if (close) {
                            stopSelf();
                        } else {
                            snapToEdge();
                        }
                        return true;
                }
                return false;
            }
        });

        try {
            wm.addView(bubble, lp);
        } catch (Exception e) {
            stopSelf();
            return;
        }
        h.post(tick);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        return START_NOT_STICKY;
    }

    private void startAsForeground() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm != null && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Floating bubble", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Shown while the floating timer bubble is on screen.");
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(this, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, 3, open,
                PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, CHANNEL)
                : new Notification.Builder(this);
        Notification n = b.setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("Floating timer is on")
                .setContentText("Tap the bubble to stop the timer. Press and hold it to open aGoldenTimer.")
                .setContentIntent(pi)
                .setOngoing(true)
                .build();
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(NOTIF_ID, n);
        }
    }

    private void update() {
        String st = MainActivity.timerState;
        if ("idle".equals(st)) {
            stopSelf();
            return;
        }
        long now = System.currentTimeMillis();
        boolean running = "running".equals(st);
        boolean paused = "paused".equals(st);
        long left = running ? MainActivity.timerEnd - now : (paused ? MainActivity.timerRemain : 0);
        boolean ringing = "ringing".equals(st) || (running && left <= 0);

        CharSequence label;
        String key;
        if (ringing) {
            key = "ring";
            label = "Time!";
        } else {
            String t = MainActivity.timerHidden ? "??:??" : fmt(left);
            key = t + (paused ? "p" : "");
            if (paused) {
                SpannableString sp = new SpannableString(t + "\npaused");
                sp.setSpan(new RelativeSizeSpan(0.62f), t.length(), sp.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
                label = sp;
            } else {
                label = t;
            }
        }
        if (!key.equals(lastText)) {
            lastText = key;
            text.setText(label);
            text.setTextSize(ringing ? 15 : (label.length() > 6 && !paused ? 12 : 14));
            bubble.setAlpha(paused ? 0.8f : 1f);
        }
        setPulse(ringing);
    }

    private static String fmt(long ms) {
        long s = Math.max(0, (ms + 999) / 1000);
        long h = s / 3600, m = (s % 3600) / 60, x = s % 60;
        return h > 0 ? String.format("%d:%02d:%02d", h, m, x) : String.format("%d:%02d", m, x);
    }

    private void setPulse(boolean on) {
        if (on && pulse == null) {
            pulse = ValueAnimator.ofFloat(1f, 1.14f);
            pulse.setDuration(420);
            pulse.setRepeatMode(ValueAnimator.REVERSE);
            pulse.setRepeatCount(ValueAnimator.INFINITE);
            pulse.addUpdateListener(a -> {
                float s = (float) a.getAnimatedValue();
                bubble.setScaleX(s);
                bubble.setScaleY(s);
            });
            pulse.start();
        } else if (!on && pulse != null) {
            pulse.cancel();
            pulse = null;
            bubble.setScaleX(1f);
            bubble.setScaleY(1f);
        }
    }

    private void showClose(boolean show) {
        if (show && !closeShown) {
            try { wm.addView(closeTarget, closeLp); closeShown = true; } catch (Exception ignored) { }
        } else if (!show && closeShown) {
            try { wm.removeView(closeTarget); } catch (Exception ignored) { }
            closeShown = false;
            closeTarget.setScaleX(1f);
            closeTarget.setScaleY(1f);
        }
    }

    private boolean nearClose() {
        DisplayMetrics dm = getResources().getDisplayMetrics();
        float bx = lp.x + size / 2f, by = lp.y + size / 2f;
        float cx = dm.widthPixels / 2f, cy = dm.heightPixels - dp(56) - dp(28);
        return Math.hypot(bx - cx, by - cy) < dp(80);
    }

    /** A spot saved while the phone was sideways can be off the edge in portrait: pull it back onto the screen. */
    private void keepOnScreen() {
        DisplayMetrics dm = getResources().getDisplayMetrics();
        lp.x = (lp.x + size / 2 < dm.widthPixels / 2) ? dp(4) : dm.widthPixels - size - dp(4);
        lp.y = Math.max(0, Math.min(lp.y, dm.heightPixels - size));
    }

    @Override
    public void onConfigurationChanged(android.content.res.Configuration c) {
        super.onConfigurationChanged(c);
        if (bubble == null || lp == null) return;
        if (snap != null) snap.cancel();
        keepOnScreen();
        safeUpdate(bubble, lp);
    }

    private void snapToEdge() {
        DisplayMetrics dm = getResources().getDisplayMetrics();
        int target = (lp.x + size / 2 < dm.widthPixels / 2) ? dp(4) : dm.widthPixels - size - dp(4);
        lp.y = Math.max(0, Math.min(lp.y, dm.heightPixels - size));
        snap = ValueAnimator.ofInt(lp.x, target);
        snap.setDuration(180);
        snap.addUpdateListener(a -> {
            lp.x = (int) a.getAnimatedValue();
            safeUpdate(bubble, lp);
        });
        snap.start();
        prefs().edit().putInt("bubbleX", target).putInt("bubbleY", lp.y).apply();
    }

    private void safeUpdate(View v, WindowManager.LayoutParams p) {
        try { wm.updateViewLayout(v, p); } catch (Exception ignored) { }
    }

    private void stopShownTimer() {
        AlarmReceiver.cancelNotification(this);
        if (!MainActivity.stopFromBubble(MainActivity.timerId)) {
            openApp();   // the page isn't running, so open the app instead
            return;
        }
        lastText = "";
        text.setText("Stopped");
        text.setTextSize(12);
        setPulse(false);
        h.removeCallbacks(tick);
        h.postDelayed(tick, 700);   // then show the next timer, or close if none are left
    }

    private void openApp() {
        Intent i = new Intent(this, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP
                        | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        try { startActivity(i); } catch (Exception ignored) { }
    }

    @Override
    public void onDestroy() {
        h.removeCallbacks(tick);
        if (pulse != null) pulse.cancel();
        if (snap != null) snap.cancel();
        showClose(false);
        if (bubble != null) {
            try { wm.removeView(bubble); } catch (Exception ignored) { }
        }
        super.onDestroy();
    }
}
