package com.agolden.hub;

import android.app.Activity;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/* Shared file: kept the same in every Android app that uses it (copied out from the kit, only the package line differs).
 * Secrets (API keys, sign-in tokens, passwords) on the phone: never in plain text and never in Documents. Each one is
 * encrypted with a key that lives in the Android Keystore (it can't be read out of the phone, not even by the app) and
 * kept in the app's own private storage. Uninstalling or "Reset the app" removes them.
 * The page uses it exactly like on Windows / Linux (window.agVault.get / set / safe); only the app's own pages can.
 *   web.addJavascriptInterface(new Vault(activity, web), "agVault"); */
public final class Vault {
    private static final String ALIAS = "agvault", PREFS = "agvault";
    private final Activity a;
    private final WebView web;
    private volatile String url = "";

    public Vault(Activity a, WebView web) { this.a = a; this.web = web; }

    /** The app's own page (the same test as the Danger zone): a site shown inside the app can't read anything. */
    private boolean ownPage() {
        final java.util.concurrent.CountDownLatch got = new java.util.concurrent.CountDownLatch(1);
        a.runOnUiThread(() -> { try { String u = web.getUrl(); url = u == null ? "" : u; } catch (Exception ignored) { } got.countDown(); });
        try { if (!got.await(2, java.util.concurrent.TimeUnit.SECONDS)) return false; } catch (InterruptedException e) { return false; }
        String u = url;
        return u.isEmpty() || u.startsWith("file:///android_asset/") || u.startsWith("https://appassets.androidplatform.net/")
            || u.startsWith("http://127.0.0.1") || u.startsWith("http://localhost") || OWN_SITE != null && u.matches(OWN_SITE);
    }
    /** Apps that show a site (with their own settings drawn on top of it) set the address it may come from. */
    public static volatile String OWN_SITE = null;

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore"); ks.load(null);
        if (ks.containsAlias(ALIAS)) return ((KeyStore.SecretKeyEntry) ks.getEntry(ALIAS, null)).getSecretKey();
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return g.generateKey();
    }
    private SharedPreferences sp() { return a.getSharedPreferences(PREFS, 0); }

    @JavascriptInterface public boolean safe() { try { return key() != null; } catch (Exception e) { return false; } }

    @JavascriptInterface public String get(String k) {
        try {
            if (k == null || !ownPage()) return null;
            String s = sp().getString(k, null); if (s == null) return null;
            byte[] all = Base64.decode(s, Base64.NO_WRAP);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, all, 0, 12));
            return new String(c.doFinal(all, 12, all.length - 12), StandardCharsets.UTF_8);
        } catch (Exception e) { return null; }
    }

    /** Empty or missing value: the secret is removed. False when it couldn't be kept encrypted (it is then not written at all). */
    @JavascriptInterface public boolean set(String k, String v) {
        try {
            if (k == null || !ownPage()) return false;
            if (v == null || v.isEmpty() || "null".equals(v) || "undefined".equals(v)) { sp().edit().remove(k).apply(); return true; }
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, key());
            byte[] iv = c.getIV(), ct = c.doFinal(v.getBytes(StandardCharsets.UTF_8)), all = new byte[iv.length + ct.length];
            System.arraycopy(iv, 0, all, 0, iv.length); System.arraycopy(ct, 0, all, iv.length, ct.length);
            return sp().edit().putString(k, Base64.encodeToString(all, Base64.NO_WRAP)).commit();
        } catch (Exception e) { return false; }
    }
}
