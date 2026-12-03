package com.agolden.goldennoise;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.util.Base64;

import org.json.JSONObject;

import java.io.BufferedOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.function.IntConsumer;

/* Create the file (saveBegin … saveEnd, saveCancel in host-bridge.md): Android's own "create document" picker (Storage
 * Access Framework) asks where (a USB key, Downloads…), the page hands over a short block of sound in base64 pieces,
 * and saveFlush writes that block as many times as the length needs, so hours of sound never sit in memory.
 * Ported from the released aGoldenNoise's MainActivity (saveBegin / saveAppend / saveFlush / saveEnd / saveCancel). */
final class SaveFile {
    /** the request code MainActivity.onActivityResult hands back through picked() */
    static final int PICK = 41;

    private final Activity a;
    /** what saveAppend got since the last flush, in order */
    private final List<byte[]> pieces = new ArrayList<>();
    /** held while the open file is written, closed or deleted: one at a time */
    private final Object lock = new Object();
    private OutputStream out;
    /** the stream under `out` (what the provider gave), for syncing it to the disk at the end */
    private OutputStream raw;
    private Uri uri;
    private String shown = "";
    /** saveCancel: the flush that's writing stops at its next piece */
    private volatile boolean stop;
    private volatile CountDownLatch picking;
    private volatile Uri chosen;
    private volatile boolean pickerFailed;

    SaveFile(Activity a) { this.a = a; }

    /** Asks where (waits for the picker). {path} once the file is open, {cancelled:true} when nothing was picked. */
    JSONObject begin(String name, String mime) throws Exception {
        synchronized (lock) { closeQuietly(); uri = null; }     // an earlier file left open stays as it is
        synchronized (pieces) { pieces.clear(); }
        stop = false;
        final CountDownLatch done = new CountDownLatch(1);
        chosen = null;
        pickerFailed = false;
        picking = done;
        final Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(mime == null || mime.isEmpty() ? "application/octet-stream" : mime)
            .putExtra(Intent.EXTRA_TITLE, name);
        a.runOnUiThread(() -> {
            try { a.startActivityForResult(i, PICK); } catch (Exception e) { pickerFailed = true; done.countDown(); }
        });
        done.await();
        if (pickerFailed) throw new Exception("picker");
        Uri u = chosen;
        if (u == null) return new JSONObject().put("cancelled", true);
        OutputStream o;
        try { o = a.getContentResolver().openOutputStream(u, "w"); } catch (Exception e) { o = null; }
        if (o == null) { delete(u); throw new Exception("open"); }        // the picker made it empty: take it away again
        String where = readable(u, name);
        synchronized (lock) { raw = o; out = new BufferedOutputStream(o, 1 << 20); uri = u; shown = where; }
        return new JSONObject().put("path", where);
    }

    /** The picker's answer (MainActivity.onActivityResult): the new document, or null when it was closed. */
    void picked(Uri u) {
        chosen = u;
        CountDownLatch l = picking;
        picking = null;
        if (l != null) l.countDown();
    }
    /** The Activity is going: a saveBegin still waiting answers "cancelled". */
    void pickerGone() { picked(null); }

    /** The next piece of the block, in base64. */
    void append(String b64) throws Exception {
        byte[] d;
        try { d = Base64.decode(b64 == null ? "" : b64, Base64.DEFAULT); } catch (IllegalArgumentException e) { throw new Exception("write"); }
        synchronized (pieces) { pieces.add(d); }
    }

    /** The most rounds one flush may write. Twin: MAX_TIMES in apps/golden-noise/desktop/src/actions/calls.ts. */
    static final long MAX_TIMES = 1_000_000L;

    /** Writes the pieces since the last flush `times` times in a row, then forgets them. `times` outside 1..MAX_TIMES
     *  (0 or less would write nothing and still answer "done") is refused as "write". */
    void flush(long times, IntConsumer progress) throws Exception {
        if (times < 1 || times > MAX_TIMES) throw new Exception("write");
        List<byte[]> block;
        synchronized (pieces) { block = new ArrayList<>(pieces); pieces.clear(); }
        synchronized (lock) {
            if (stop) throw new Exception("stopped");
            if (out == null) throw new Exception("write");
            int last = -1;
            try {
                for (long k = 0; k < times; k++) {
                    for (byte[] p : block) {
                        if (stop) throw new Exception("stopped");
                        out.write(p);
                    }
                    int pct = (int) ((k + 1) * 100 / times);
                    if (times > 1 && pct != last) { last = pct; progress.accept(pct); }
                }
                out.flush();
            } catch (IOException e) {
                throw new Exception(stop ? "stopped" : code(e));
            }
        }
    }

    /** Closes the finished file, on the disk first (a USB key may be pulled out next). {path}: where it is. */
    JSONObject end() throws Exception {
        synchronized (lock) {
            if (out == null) throw new Exception(stop ? "stopped" : "write");
            OutputStream o = out, r = raw;
            out = null;
            raw = null;
            try {
                o.flush();
                // a file stream (the usual answer for a document) can be synced; a provider's own stream syncs on close
                if (r instanceof java.io.FileOutputStream) ((java.io.FileOutputStream) r).getFD().sync();
            } catch (IOException e) {
                try { o.close(); } catch (Exception ignored) { }
                throw new Exception(code(e));      // uri kept: saveCancel deletes it
            }
            try { o.close(); } catch (IOException e) { throw new Exception(code(e)); }      // uri kept: saveCancel deletes it
            uri = null;
            return new JSONObject().put("path", shown);
        }
    }

    /** Gives up: stops the writing, closes the file and deletes it. Nothing open: nothing happens. */
    void cancel() {
        stop = true;
        synchronized (pieces) { pieces.clear(); }
        synchronized (lock) {
            closeQuietly();
            if (uri != null) delete(uri);
            uri = null;
        }
    }

    private void closeQuietly() {
        if (out == null) return;
        try { out.close(); } catch (Exception ignored) { }
        out = null;
        raw = null;
    }
    private void delete(Uri u) {
        try { DocumentsContract.deleteDocument(a.getContentResolver(), u); } catch (Exception ignored) { }
    }

    /** The error code the page explains: the drive is full, the file passed FAT32's 4 GB, or it couldn't write. */
    static String code(IOException e) {
        String m = String.valueOf(e.getMessage());
        if (m.contains("ENOSPC") || m.contains("No space")) return "full";
        if (m.contains("EFBIG") || m.contains("too large")) return "toobig";
        return "write";
    }

    /** Where the file is, for people: "Download/x.wav" on the phone, "<USB key's id>/x.wav" elsewhere, or its name. */
    private String readable(Uri u, String fallback) {
        try {
            if ("com.android.externalstorage.documents".equals(u.getAuthority())) {
                String[] id = DocumentsContract.getDocumentId(u).split(":", 2);
                if (id.length == 2) return ("primary".equals(id[0]) ? "" : id[0] + "/") + id[1];
            }
        } catch (Exception ignored) { }
        try (Cursor c = a.getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (Exception ignored) { }
        return fallback;
    }
}
