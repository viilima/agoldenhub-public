package com.agolden.goldenspecs;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/* vaultGet / vaultSet (host-bridge.md): secrets (the Claude key) on the phone, never in plain text and never in
 * Documents. Each one is encrypted with a key that lives in the Android Keystore (it can't be read out of the phone,
 * not even by the app) and kept in the app's own private storage. Uninstalling or "Reset the app" removes them.
 * Copied unchanged (but this package line and this comment) from aGoldenNoise's Vault.java
 * (apps/golden-noise/android/app/src/main/java/com/agolden/goldennoise/Vault.java); cross-app copy, recorded debt.
 * The released aGoldenSpecs's Vault.java (window.agVault there) used the same Keystore alias `agvault`, SharedPreferences
 * file `agvault` and format (base64 of a 12-byte IV + AES-GCM), so the Claude key it kept under `agc.key` is read here.
 * Changed from it: answers through HUBA (MainActivity checks the page is the app's own), and a value that can't be
 * encrypted is kept in memory while the app runs (safe = false), as the desktop app does, instead of not at all. */
final class Vault {
    private static final String ALIAS = "agvault", PREFS = "agvault";
    /** what couldn't be encrypted: kept only while the app runs */
    private static final Map<String, String> MEMORY = new ConcurrentHashMap<>();
    private final Context c;

    Vault(Context c) { this.c = c.getApplicationContext(); }

    private static synchronized SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(ALIAS)) return ((KeyStore.SecretKeyEntry) ks.getEntry(ALIAS, null)).getSecretKey();
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return g.generateKey();
    }
    private SharedPreferences sp() { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    /** The secret kept under `k`; "" when there is none (or it can't be read any more). */
    String get(String k) {
        if (k == null || k.isEmpty()) return "";
        String kept = MEMORY.get(k);
        if (kept != null) return kept;
        try {
            String s = sp().getString(k, null);
            if (s == null) return "";
            byte[] all = Base64.decode(s, Base64.NO_WRAP);
            Cipher x = Cipher.getInstance("AES/GCM/NoPadding");
            x.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, all, 0, 12));
            return new String(x.doFinal(all, 12, all.length - 12), StandardCharsets.UTF_8);
        } catch (Exception e) { return ""; }
    }

    /** Keeps `v` under `k` ("" removes it). True when it is kept encrypted, false when only in memory while the app runs. */
    boolean set(String k, String v) throws Exception {
        if (k == null || k.isEmpty()) throw new Exception("Missing key.");
        MEMORY.remove(k);
        if (v == null || v.isEmpty()) { sp().edit().remove(k).apply(); return true; }
        try {
            Cipher x = Cipher.getInstance("AES/GCM/NoPadding");
            x.init(Cipher.ENCRYPT_MODE, key());
            byte[] iv = x.getIV(), ct = x.doFinal(v.getBytes(StandardCharsets.UTF_8)), all = new byte[iv.length + ct.length];
            System.arraycopy(iv, 0, all, 0, iv.length);
            System.arraycopy(ct, 0, all, iv.length, ct.length);
            if (sp().edit().putString(k, Base64.encodeToString(all, Base64.NO_WRAP)).commit()) return true;
        } catch (Exception ignored) { }
        sp().edit().remove(k).apply();          // never an older value next to the new one
        MEMORY.put(k, v);
        return false;
    }
}
