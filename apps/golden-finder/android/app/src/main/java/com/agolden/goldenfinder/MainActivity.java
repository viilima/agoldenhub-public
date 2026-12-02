package com.agolden.goldenfinder;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebView;

/** aGoldenFinder for Android: one WebView showing the svelte-app build (assets/index.html). Scaffolded by `turbo gen app`; grow it from here. */
public class MainActivity extends Activity {
    private WebView web;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        setContentView(web);
        if (saved == null) web.loadUrl("file:///android_asset/index.html");
        else web.restoreState(saved);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
