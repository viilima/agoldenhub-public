package com.agolden.shared;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

/* Settings → Danger zone: "Reset the app" and "Uninstall" (window.AGDanger; what the page expects:
 * packages/page/src/danger.ts). The page asks for 3 presses; this file then asks once more in a pop-up, so nothing on a
 * page can do it by itself. Only the app's own pages can ask (a web page shown inside the app can't).
 * Two looks, as released:
 *   new Danger(activity, web)          the aGolden kit's: a pop-up drawn by the app (black and gold); Uninstall keeps the
 *                                      files you saved (Documents/aGoldenApps/<App>) unless its unticked box is ticked
 *                                      (aGoldenNoise, aGoldenTimer)
 *   Danger.androidDialog(activity, web) Android's own dialog, no "saved files" box (aGoldenHub)
 *   web.addJavascriptInterface(danger, "AGDanger"); */
public final class Danger {
    private final Activity a;
    private final WebView web;
    private final boolean ownDialog;
    private volatile String url = "";

    public Danger(Activity a, WebView web) { this(a, web, true); }

    /** aGoldenHub's: Android's own dialog and no "saved files" box. */
    public static Danger androidDialog(Activity a, WebView web) { return new Danger(a, web, false); }

    private Danger(Activity a, WebView web, boolean ownDialog) { this.a = a; this.web = web; this.ownDialog = ownDialog; }

    /** The app's own page: its files, its local address, or (for apps showing a site) the page script it adds there. */
    private boolean ownPage() {
        final java.util.concurrent.CountDownLatch got = new java.util.concurrent.CountDownLatch(1);
        a.runOnUiThread(() -> { try { String u = web.getUrl(); url = u == null ? "" : u; } catch (Exception ignored) { } got.countDown(); });
        try { if (!got.await(2, java.util.concurrent.TimeUnit.SECONDS)) return false; } catch (InterruptedException e) { return false; }
        String u = url;
        return isOwnUrl(u);
    }
    /** The app's own address, compared part by part (a prefix would let "http://localhost.example" through): its asset
     *  files, the asset loader's host, this phone's own local server (development), or OWN_SITE. No address (nothing
     *  loaded yet) isn't a page of its own. */
    public static boolean isOwnUrl(String u) {
        if (u == null || u.isEmpty()) return false;
        if (OWN_SITE != null && u.matches(OWN_SITE)) return true;
        java.net.URI p;
        try { p = new java.net.URI(u).normalize(); } catch (Exception e) { return false; }
        String scheme = p.getScheme() == null ? "" : p.getScheme().toLowerCase(java.util.Locale.ROOT);
        String host = p.getHost() == null ? "" : p.getHost().toLowerCase(java.util.Locale.ROOT);
        String path = p.getPath() == null ? "" : p.getPath();
        if (path.contains("..")) return false;
        if ("file".equals(scheme)) return host.isEmpty() && path.startsWith("/android_asset/");
        if ("https".equals(scheme)) return "appassets.androidplatform.net".equals(host) && p.getPort() == -1;
        if ("http".equals(scheme)) return "127.0.0.1".equals(host) || "localhost".equals(host);
        return false;
    }
    /** Apps that show a site (with their own settings drawn on top of it) set the address it may come from. */
    public static volatile String OWN_SITE = null;

    @JavascriptInterface public String info() {
        try { return new JSONObject().put("android", true).put("can", new JSONObject().put("reset", true).put("uninstall", true).put("uninstallAll", false)).toString(); }
        catch (Exception e) { return "{}"; }
    }

    @JavascriptInterface public String run(String what) {
        if (!"reset".equals(what) && !"uninstall".equals(what)) return "{\"ok\":false}";
        if (!ownPage()) return "{\"ok\":false,\"note\":\"Only the app's own Settings can do this.\"}";
        final String name = a.getApplicationInfo().loadLabel(a.getPackageManager()).toString();
        final boolean reset = "reset".equals(what);
        if (!ownDialog) { a.runOnUiThread(() -> askAndroid(name, reset)); return "{\"ok\":true}"; }
        final long[] saved = reset ? new long[]{0, 0} : savedFiles(name);          // how many files, how many bytes
        a.runOnUiThread(() -> {
            String q = reset ? "Reset " + name + "?" : "Uninstall " + name + "?";
            String d = reset
                ? "Every setting goes back to how it was on the first start, and what " + name + " keeps (sign-ins, lists, history) is deleted. Files you saved (in Documents/aGoldenApps or the folder you picked) stay.\n\n" + name + " closes; open it again to start fresh."
                : "Android asks once more, then removes " + name + " and what it keeps (settings, sign-ins, lists). Files you saved stay on the phone, in " + HOME + folder(name) + " or the folder you picked, unless you tick the box.";
            String box = !reset && saved[0] > 0 ? "Also delete my saved files (" + saved[0] + (saved[0] == 1 ? " file, " : " files, ") + size(saved[1]) + "). Your saved files are deleted now, even if you then cancel Android's uninstall." : null;
            ask(q, d, box, reset ? "Yes, reset it" : "Yes, uninstall it", (alsoFiles) -> {
                if (reset) clear();
                else {
                    if (alsoFiles) deleteSaved(name);
                    uninstall();
                }
            });
        });
        return "{\"ok\":true}";
    }

    /** aGoldenHub's question: Android's own dialog, No picked first. */
    private void askAndroid(String name, boolean reset) {
        String q = reset ? "Reset " + name + "?" : "Uninstall " + name + "?";
        String d = reset
            ? "Every setting goes back to how it was on the first start, and what " + name + " keeps (sign-ins, lists, history) is deleted. Files you saved (in Documents or the folder you picked) stay.\n\n" + name + " closes; open it again to start fresh."
            : "Android asks once more, then removes " + name + " and what it keeps. Files you saved (in Documents or the folder you picked) stay.";
        new AlertDialog.Builder(a)
            .setTitle(q).setMessage(d)
            .setNegativeButton("No", null)
            .setPositiveButton(reset ? "Yes, reset it" : "Yes, uninstall it", (dlg, w) -> { if (reset) clear(); else uninstall(); })
            .show().getButton(AlertDialog.BUTTON_NEGATIVE).requestFocus();      // No is the one picked first (TV remote, keyboard)
    }

    private void clear() {
        try { ((ActivityManager) a.getSystemService(Context.ACTIVITY_SERVICE)).clearApplicationUserData(); } catch (Exception ignored) { }
    }

    private void uninstall() {
        try {
            Intent i = new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + a.getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            a.startActivity(i);
        } catch (Exception e) {
            try { a.startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + a.getPackageName()))); } catch (Exception ignored) { }
        }
    }

    /* ---------------------------------------------------------------- the files the app saved (Documents/aGoldenApps/<App>) */
    static final String HOME = "Documents/aGoldenApps/";
    /** The app's folder name: its plain name, the same for your own copy and any other copy. */
    static String folder(String label) { return label.replaceAll(" (Private|Test)$", ""); }
    private android.database.Cursor mine(String name) {
        String f = folder(name);
        String[] tops = {"Documents/aGoldenApps", "Documents", "Download", "Pictures", "Movies", "Music"};
        StringBuilder sel = new StringBuilder(); String[] args = new String[tops.length];
        for (int i = 0; i < tops.length; i++) { sel.append(i == 0 ? "" : " OR ").append(android.provider.MediaStore.MediaColumns.RELATIVE_PATH).append(" LIKE ?"); args[i] = tops[i] + "/" + f + "/%"; }
        return a.getContentResolver().query(android.provider.MediaStore.Files.getContentUri("external"),
            new String[]{android.provider.MediaStore.MediaColumns._ID, android.provider.MediaStore.MediaColumns.SIZE}, sel.toString(), args, null);
    }
    /** {files, bytes}: only what this app saved itself (Android shows an app its own files). */
    private long[] savedFiles(String name) {
        long n = 0, b = 0;
        if (android.os.Build.VERSION.SDK_INT < 29) return new long[]{0, 0};
        try (android.database.Cursor k = mine(name)) { while (k != null && k.moveToNext()) { n++; b += k.getLong(1); } } catch (Exception ignored) { }
        return new long[]{n, b};
    }
    private void deleteSaved(String name) {
        java.util.List<Long> ids = new java.util.ArrayList<>();
        try (android.database.Cursor k = mine(name)) { while (k != null && k.moveToNext()) ids.add(k.getLong(0)); } catch (Exception ignored) { }
        Uri files = android.provider.MediaStore.Files.getContentUri("external");
        for (long id : ids) { try { a.getContentResolver().delete(android.content.ContentUris.withAppendedId(files, id), null, null); } catch (Exception ignored) { } }
    }
    private static String size(long b) { return b >= 1073741824L ? String.format(java.util.Locale.US, "%.1f GB", b / 1073741824.0) : b >= 1048576L ? Math.round(b / 1048576.0) + " MB" : Math.max(1, Math.round(b / 1024.0)) + " KB"; }

    /* ---------------------------------------------------------------- the app's own pop-up (its colours, not Android's grey box) */
    interface Answer { void yes(boolean boxTicked); }
    /** A question drawn by the app itself: black and gold, No picked first, an optional unticked box. Only Yes does anything. */
    private void ask(String title, String text, String box, String yes, Answer then) {
        final android.app.Dialog dlg = new android.app.Dialog(a);
        dlg.requestWindowFeature(android.view.Window.FEATURE_NO_TITLE);
        final float dp = a.getResources().getDisplayMetrics().density;
        final int GOLD = 0xFFE3B341, TEXT = 0xFFE8E6DF, DIM = 0xFF9AA1AD, PANEL = 0xFF0C0D10, LINE = 0xFF2C3038;
        android.widget.LinearLayout col = new android.widget.LinearLayout(a); col.setOrientation(android.widget.LinearLayout.VERTICAL);
        int pad = (int) (20 * dp); col.setPadding(pad, pad, pad, (int) (14 * dp));
        android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable(); bg.setColor(PANEL); bg.setCornerRadius(10 * dp); bg.setStroke((int) Math.max(1, dp), GOLD);
        col.setBackground(bg);
        android.widget.TextView t = new android.widget.TextView(a); t.setText(title); t.setTextColor(GOLD); t.setTextSize(18); t.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        col.addView(t);
        android.widget.TextView m = new android.widget.TextView(a); m.setText(text); m.setTextColor(TEXT); m.setTextSize(14); m.setPadding(0, (int) (10 * dp), 0, (int) (12 * dp)); m.setLineSpacing(0, 1.25f);
        android.widget.ScrollView sc = new android.widget.ScrollView(a); sc.addView(m);
        col.addView(sc, new android.widget.LinearLayout.LayoutParams(-1, 0, 1));
        final android.widget.CheckBox cb = box == null ? null : new android.widget.CheckBox(a);
        if (cb != null) {
            cb.setText(box); cb.setTextColor(DIM); cb.setTextSize(13); cb.setChecked(false);
            cb.setButtonTintList(android.content.res.ColorStateList.valueOf(GOLD)); cb.setPadding((int) (6 * dp), 0, 0, 0);
            col.addView(cb, new android.widget.LinearLayout.LayoutParams(-1, -2));
        }
        android.widget.LinearLayout row = new android.widget.LinearLayout(a); row.setGravity(android.view.Gravity.END); row.setPadding(0, (int) (12 * dp), 0, 0);
        android.widget.Button no = btn("No", TEXT, LINE, dp), ok = btn(yes, 0xFFFFFFFF, 0xFFE5534B, dp);
        android.widget.LinearLayout.LayoutParams lp = new android.widget.LinearLayout.LayoutParams(-2, -2); lp.setMarginStart((int) (8 * dp));
        row.addView(no); row.addView(ok, lp); col.addView(row);
        no.setOnClickListener((v) -> dlg.dismiss());
        ok.setOnClickListener((v) -> { boolean ticked = cb != null && cb.isChecked(); dlg.dismiss(); then.yes(ticked); });
        dlg.setContentView(col);
        if (dlg.getWindow() != null) {
            dlg.getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0));
            dlg.getWindow().setLayout((int) Math.min(a.getResources().getDisplayMetrics().widthPixels - 32 * dp, 480 * dp), -2);
        }
        dlg.show(); no.requestFocus();          // No is the one picked first (TV remote, keyboard)
    }
    private android.widget.Button btn(String label, int text, int fill, float dp) {
        android.widget.Button b = new android.widget.Button(a); b.setText(label); b.setAllCaps(false); b.setTextColor(text); b.setTextSize(14);
        android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable(); g.setCornerRadius(4 * dp);
        if (fill == 0xFF2C3038) { g.setColor(0); g.setStroke((int) Math.max(1, dp), fill); } else g.setColor(fill);
        b.setBackground(g); b.setPadding((int) (14 * dp), (int) (8 * dp), (int) (14 * dp), (int) (8 * dp)); b.setMinHeight(0); b.setMinimumHeight(0); b.setFocusable(true);
        return b;
    }
}
