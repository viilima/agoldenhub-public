package com.agolden.goldennoise;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/* claude (host-bridge.md): the speaker lookup asks Claude from here, with the key only this app holds (Vault, under
 * CLAUDE_KEY), because the page opens from the APK's assets and can't always reach the API itself, and so the key
 * never reaches the page. Only https://api.anthropic.com/v1/messages. Ported from the released aGoldenNoise's
 * MainActivity.httpPost. Twin: apps/golden-noise/desktop/src/core/claude.ts. */
final class Net {
    static final String MESSAGES = "https://api.anthropic.com/v1/messages";
    /** the Vault entry: the released app's name for it */
    static final String CLAUDE_KEY = "agn.spkKey";
    /** a request longer than this isn't sent */
    static final int MAX_REQUEST = 200_000;

    private Net() { }

    /** POSTs one Messages API request with `key`; {status, answer} whatever the status (answer: the JSON, or null).
     *  "no-key" without a key, "too-long" for a request over MAX_REQUEST, "network" when it can't get there. */
    static JSONObject askClaude(String key, JSONObject request) throws Exception {
        if (key == null || key.isEmpty()) throw new Exception("no-key");
        byte[] data = request.toString().getBytes(StandardCharsets.UTF_8);
        if (data.length > MAX_REQUEST) throw new Exception("too-long");
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(MESSAGES).openConnection();
            c.setInstanceFollowRedirects(false);           // the key in the headers goes nowhere else
            c.setRequestMethod("POST");
            c.setConnectTimeout(20000);
            c.setReadTimeout(180000);                       // a web search turn can take minutes
            c.setDoOutput(true);
            c.setRequestProperty("content-type", "application/json");
            c.setRequestProperty("x-api-key", key);
            c.setRequestProperty("anthropic-version", "2023-06-01");
            c.setFixedLengthStreamingMode(data.length);
            try (OutputStream o = c.getOutputStream()) { o.write(data); }
            int status = c.getResponseCode();
            InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream();
            String text = in == null ? "" : readAll(in);
            Object answer = JSONObject.NULL;
            try { answer = new JSONObject(text); } catch (Exception ignored) { }
            return new JSONObject().put("status", status).put("answer", answer);
        } catch (IOException e) {
            throw new Exception("network");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** All of a stream as UTF-8 text; closes it. */
    static String readAll(InputStream in) throws IOException {
        try (InputStream i = in) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = i.read(buf)) != -1) b.write(buf, 0, n);
            return new String(b.toByteArray(), StandardCharsets.UTF_8);
        }
    }
}
