package com.agolden.kit;

import android.app.Activity;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/* The parts of an aGolden app's MainActivity that are the same in every app (aGoldenHub, aGoldenNoise, aGoldenSpecs,
 * aGoldenTimer): the queue of code waiting to run in the page until it has loaded, the HUBA answer line
 * (window.hubDone), the Back key (window.agBack) and the phone's bars following the page's theme (window.agAndroid).
 * Each app keeps its own HUBA bridge (which page may call, which thread answers, its calls) and uses these:
 *   page = new Page(activity, web);
 *   web.addJavascriptInterface(page.theme(), "agAndroid");
 *   onPageFinished → page.loaded();   answering a call → page.js(Page.done(id, ok, out));   onBackPressed → page.back(); */
public final class Page {
    private static final Pattern RGB = Pattern.compile("(\\d+)\\D+(\\d+)\\D+(\\d+)");

    private final Activity a;
    private final WebView web;
    private boolean ready;
    private final ArrayList<String> waiting = new ArrayList<>();

    public Page(Activity a, WebView web) { this.a = a; this.web = web; }

    /** The page has loaded (WebViewClient.onPageFinished, UI thread): the code waiting for it runs now. */
    public void loaded() {
        ready = true;
        for (String c : waiting) web.evaluateJavascript(c, null);
        waiting.clear();
    }

    /** Runs code in the page; before it has loaded, once it has (answers to calls go at once). Any thread. */
    public void js(String code) { a.runOnUiThread(() -> run(code)); }

    /** js() for code already on the UI thread. */
    public void run(String code) {
        if (ready || code.startsWith("window.hubDone(")) web.evaluateJavascript(code, null);
        else waiting.add(code);
    }

    /** The line answering HUBA call `id`: window.hubDone(id, ok, json). */
    public static String done(int id, boolean ok, String out) {
        return "window.hubDone(" + id + "," + ok + "," + JSONObject.quote(out) + ")";
    }

    /** A failed call's answer: {"error": the exception's message}, the error code the page explains. */
    public static String error(Throwable e) {
        return "{\"error\":" + JSONObject.quote(e.getMessage() == null ? "Something went wrong." : e.getMessage()) + "}";
    }

    /** Back, the same in every aGolden app: close the inner screen that's open, otherwise go to the first tab,
     *  otherwise leave the app (it keeps running in the background, like Home). */
    public void back() {
        web.evaluateJavascript("(function(){try{return !!(window.agBack&&window.agBack());}catch(e){return false;}})()", v -> {
            if (!"true".equals(v)) { try { a.moveTaskToBack(true); } catch (Exception e) { a.finish(); } }
        });
    }

    /** window.agAndroid: the page says which theme is on (Dark, Light, AMOLED) and its background colour, and the
     *  phone's bars match it. */
    public Object theme() {
        return new Object() {
            @JavascriptInterface public void theme(String t) { a.runOnUiThread(() -> bars(t)); }
        };
    }

    /** The phone's status and navigation bars take the page's background ("dark|rgb(20, 22, 26)"), with dark icons in Light. */
    @SuppressWarnings("deprecation")
    public void bars(String s) {
        try {
            String t = s == null ? "" : s.split("\\|")[0];
            int c = 0xFF000000;
            Matcher m = RGB.matcher(s == null ? "" : s);
            if (m.find()) c = 0xFF000000 | (Integer.parseInt(m.group(1)) << 16) | (Integer.parseInt(m.group(2)) << 8) | Integer.parseInt(m.group(3));
            else if ("light".equals(t)) c = 0xFFF3F4F6;
            Window w = a.getWindow();
            w.setStatusBarColor(c);
            w.setNavigationBarColor(c);
            web.setBackgroundColor(c);
            View d = w.getDecorView();
            int f = d.getSystemUiVisibility(), lightBits = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            d.setSystemUiVisibility("light".equals(t) ? (f | lightBits) : (f & ~lightBits));
        } catch (Exception ignored) {}
    }
}
