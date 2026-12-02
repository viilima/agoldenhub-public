package com.agolden.goldenspecs;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;

/* httpPost (host-bridge.md): "Explain it" asks Claude from here, because the page opens from the APK's assets and
 * can't always reach the API itself. Only https://api.anthropic.com/.
 * Copied unchanged (but this package line and this comment) from aGoldenNoise's Net.java
 * (apps/golden-noise/android/app/src/main/java/com/agolden/goldennoise/Net.java); cross-app copy, recorded debt.
 * The released aGoldenSpecs's Android code had no httpPost. */
final class Net {
    static final String CLAUDE = "https://api.anthropic.com/";

    private Net() { }

    /** POSTs `body` with `headers`; {status, body} whatever the status. "not-allowed" for any other address, "network" when it can't get there. */
    static JSONObject postToClaude(String url, JSONObject headers, String body) throws Exception {
        if (url == null || !url.startsWith(CLAUDE)) throw new Exception("not-allowed");
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setInstanceFollowRedirects(false);           // the key in the headers goes nowhere else
            c.setRequestMethod("POST");
            c.setConnectTimeout(20000);
            c.setReadTimeout(180000);                       // a web search turn can take minutes
            c.setDoOutput(true);
            if (headers != null)
                for (Iterator<String> it = headers.keys(); it.hasNext(); ) { String k = it.next(); c.setRequestProperty(k, headers.optString(k)); }
            byte[] data = (body == null ? "" : body).getBytes(StandardCharsets.UTF_8);
            c.setFixedLengthStreamingMode(data.length);
            try (OutputStream o = c.getOutputStream()) { o.write(data); }
            int status = c.getResponseCode();
            InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream();
            return new JSONObject().put("status", status).put("body", in == null ? "" : readAll(in));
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
