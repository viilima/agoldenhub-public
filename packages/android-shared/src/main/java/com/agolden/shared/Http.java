package com.agolden.shared;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Reading answers and downloading GitHub release files, with the update token kept off every other host. */
public final class Http {
    private Http() { }

    /** All of a stream as UTF-8 text; closes it. */
    public static String readAll(InputStream in) throws IOException {
        try (InputStream i = in) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = i.read(buf)) != -1) b.write(buf, 0, n);
            return new String(b.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    /** A GET of `url` that doesn't follow redirects (follow() does, without the token): 15 s to connect, 30 s without
     *  data, `accept`, and the GitHub token as a Bearer header when `token` isn't empty. */
    public static HttpURLConnection get(String url, String accept, String token) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setInstanceFollowRedirects(false);
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        if (!token.isEmpty()) c.setRequestProperty("Authorization", "Bearer " + token);
        c.setRequestProperty("Accept", accept);
        return c;
    }

    /** Sends `c` and follows one redirect: GitHub answers a release file's API address with its file host, which must
     *  not get the token, so the new connection carries no headers. Only to https, and no further redirect. Use the
     *  connection it returns (its response code is already read). */
    public static HttpURLConnection follow(HttpURLConnection c) throws IOException {
        int code = c.getResponseCode();
        if (code < 300 || code >= 400) return c;
        String loc = c.getHeaderField("Location");
        c.disconnect();
        if (loc == null || !loc.startsWith("https://")) throw new IOException("GitHub sent the download somewhere that isn't https, so it wasn't followed.");
        HttpURLConnection next = (HttpURLConnection) new URL(loc).openConnection();
        next.setInstanceFollowRedirects(false);
        next.setConnectTimeout(15000);
        next.setReadTimeout(30000);
        next.getResponseCode();
        return next;
    }
}
