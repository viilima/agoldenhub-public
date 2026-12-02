package com.agolden.goldenspecs;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.UriPermission;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.MediaStore;

import org.json.JSONObject;

import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.function.Predicate;

/* Where reports are saved (saveFile, openFile, shareFile, saveDirGet / saveDirPick / saveDirReset in host-bridge.md).
 * Without a picked folder, files go to Documents/aGoldenApps/aGoldenSpecs through MediaStore (no storage permission
 * needed: Android lets an app write and read back its own files there). Settings → Where files are saved → Change…
 * picks a folder through the Storage Access Framework (SaveDirActivity), kept as a persisted document-tree permission.
 * Ported from the released aGoldenSpecs's SaveDir.java (the aGolden kit's shared file; github.com/SirGoldenTaco/
 * agoldenspecs-public, android/…/SaveDir.java). Kept exactly, so a folder picked in the released app is still used and
 * the one-time move is not repeated: the `agsavedir` SharedPreferences, key `tree` (the picked tree URI, "" for the
 * default) and `home2` (true once the older folders were moved). Its keys `top` (always "Download" in this app) and `msg`
 * (a note for the released page's Settings card) are no longer written or read.
 * Changed: the page asks through HUBA calls with answers (the released AGSaveDir bridge and its agSaveDirChanged
 * callback are gone); saving itself moved here from MainActivity; a taken name gets " (2)", " (3)"…; and moving the
 * saved files only ever moves this app's own files from the default folder, never the contents of a folder the user
 * picked (the released app walked the whole picked folder and moved everything in it). */
final class SaveDir {
    static final String APP = "aGoldenSpecs";
    static final String PREFS = "agsavedir";
    /** every aGolden app's folder on the phone: Documents/aGoldenApps/<App> */
    static final String HOME = "Documents/aGoldenApps/";
    /** the folder the released app saved into before HOME existed (Download/aGoldenSpecs) */
    private static final String OLD_TOP = "Download";

    private SaveDir() { }

    private static SharedPreferences sp(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    /** The folder the user picked (and the app can still write to), or null for the default. */
    static Uri tree(Context c) {
        String s = sp(c).getString("tree", "");
        if (s == null || s.isEmpty()) return null;
        Uri u = Uri.parse(s);
        for (UriPermission p : c.getContentResolver().getPersistedUriPermissions())
            if (p.getUri().equals(u) && p.isWritePermission()) return u;
        return null;
    }

    /** Where new files go without a picked folder: Documents/aGoldenApps/aGoldenSpecs, or a folder used before while it
     *  still holds files (a file Android refused to move keeps that folder in use, as released). */
    static String place(Context c) {
        if (hasFiles(c, OLD_TOP + "/" + APP + "/")) return OLD_TOP + "/" + APP;
        if (hasFiles(c, "Documents/" + APP + "/")) return "Documents/" + APP;
        return HOME + APP;
    }

    /** The save folder for people: "Documents/aGoldenApps/aGoldenSpecs", or the picked one ("Reports", "SD card 1A2B-3C4D: Reports"). */
    static String dir(Context c) {
        Uri t = tree(c);
        return t == null ? place(c) : labelOf(t);
    }

    static String labelOf(Uri t) {
        String id = DocumentsContract.getTreeDocumentId(t);
        int i = id.indexOf(':');
        String vol = i > 0 ? id.substring(0, i) : "", p = i >= 0 ? id.substring(i + 1) : id;
        return ("primary".equals(vol) ? "" : "SD card " + vol + ": ") + (p.isEmpty() ? "(the whole storage)" : p);
    }

    /** saveDirGet: {dir, custom}. */
    static JSONObject state(Context c) throws Exception {
        return new JSONObject().put("dir", dir(c)).put("custom", tree(c) != null);
    }

    /* ---------------------------------------------------------------- saving */

    /** saveFile: writes `data` as a new file in the save folder. {path: the folder for people, name: the file's name
     *  (a taken one gets " (2)"), uri: what openFile / shareFile take}. Error: "write". */
    static JSONObject save(Context c, String name, String mime, byte[] data) throws Exception {
        ContentResolver cr = c.getContentResolver();
        String clean = cleanName(name), type = mime == null || mime.isEmpty() ? "application/octet-stream" : mime;
        Uri item = null;
        String where = null;
        try {
            Uri t = tree(c);
            if (t != null) {
                try {
                    Uri root = root(t);
                    List<String> names = childNames(cr, t, DocumentsContract.getDocumentId(root));
                    item = DocumentsContract.createDocument(cr, root, type, unique(clean, names::contains));
                    if (item != null) where = labelOf(t);
                } catch (Exception ignored) { item = null; }     // the folder is gone (SD card out): saved the usual way below
            }
            if (item == null) {
                String base = place(c);
                item = insert(cr, base, clean, type);
                if (item == null && base.startsWith("Documents/")) { base = OLD_TOP + "/" + APP; item = insert(cr, base, clean, type); }
                if (item == null) throw new Exception("write");
                where = base;
            }
            try (OutputStream os = cr.openOutputStream(item, "w")) {
                if (os == null) throw new Exception("write");
                os.write(data);
            }
            if (!isDoc(c, item)) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                cr.update(item, v, null, null);
            }
            return new JSONObject().put("path", where).put("name", displayName(cr, item, clean)).put("uri", item.toString());
        } catch (Exception e) {
            if (item != null) drop(c, item);
            throw new Exception("write");
        }
    }

    /** A new pending MediaStore file in `base` (Documents/…: the Files collection; Download/…: Downloads), or null. */
    private static Uri insert(ContentResolver cr, String base, String name, String mime) {
        Uri coll = base.startsWith("Documents/") ? MediaStore.Files.getContentUri("external") : MediaStore.Downloads.EXTERNAL_CONTENT_URI;
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, unique(name, n -> exists(cr, base, n)));
        v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, base + "/");
        v.put(MediaStore.MediaColumns.IS_PENDING, 1);
        try { return cr.insert(coll, v); } catch (Exception e) { return null; }       // this Android doesn't allow it there
    }

    private static boolean exists(ContentResolver cr, String base, String name) {
        try (Cursor q = cr.query(MediaStore.Files.getContentUri("external"), new String[]{MediaStore.MediaColumns._ID},
                MediaStore.MediaColumns.RELATIVE_PATH + " = ? AND " + MediaStore.MediaColumns.DISPLAY_NAME + " = ?",
                new String[]{base + "/", name}, null)) {
            return q != null && q.getCount() > 0;
        } catch (Exception e) { return false; }
    }

    private static List<String> childNames(ContentResolver cr, Uri tree, String docId) {
        List<String> out = new ArrayList<>();
        try (Cursor k = cr.query(DocumentsContract.buildChildDocumentsUriUsingTree(tree, docId), new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
            while (k != null && k.moveToNext()) out.add(k.getString(0));
        } catch (Exception ignored) { }
        return out;
    }

    /** "report.txt", or "report (2).txt", "report (3).txt"… when the name is taken. Never overwrites. */
    static String unique(String name, Predicate<String> taken) {
        if (!taken.test(name)) return name;
        int dot = name.lastIndexOf('.');
        String stem = dot > 0 ? name.substring(0, dot) : name, ext = dot > 0 ? name.substring(dot) : "";
        for (int i = 2; i < 1000; i++) {
            String n = stem + " (" + i + ")" + ext;
            if (!taken.test(n)) return n;
        }
        return stem + " (" + System.currentTimeMillis() + ")" + ext;
    }

    /** No path separators or control characters; at most 180 characters (the end kept: it holds the extension). */
    static String cleanName(String n) {
        n = n == null ? "" : n.replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", "_").trim();
        if (n.length() > 180) n = n.substring(n.length() - 180);
        return n.isEmpty() || n.startsWith(".") ? "aGoldenSpecs" + n : n;
    }

    private static String displayName(ContentResolver cr, Uri u, String fallback) {
        try (Cursor k = cr.query(u, new String[]{MediaStore.MediaColumns.DISPLAY_NAME}, null, null, null)) {
            if (k != null && k.moveToFirst() && k.getString(0) != null) return k.getString(0);
        } catch (Exception ignored) { }
        return fallback;
    }

    /** Whether this app already saved files in that folder ("Download/aGoldenSpecs/"). */
    static boolean hasFiles(Context c, String relDir) {
        try (Cursor q = c.getContentResolver().query(MediaStore.Files.getContentUri("external"), new String[]{MediaStore.MediaColumns._ID},
                MediaStore.MediaColumns.RELATIVE_PATH + " LIKE ?", new String[]{relDir + "%"}, null)) {
            return q != null && q.getCount() > 0;
        } catch (Exception e) { return false; }
    }

    /* ---------------------------------------------------------------- openFile / shareFile: only files in the save folder */

    /** The app's own saved files: in the picked folder, or a MediaStore file in one of its folders (…/aGoldenSpecs/). */
    static boolean owns(Context c, Uri u) {
        if (u == null || !ContentResolver.SCHEME_CONTENT.equals(u.getScheme()) || u.getAuthority() == null) return false;
        Uri t = tree(c);
        try {
            if (t != null && u.getAuthority().equals(t.getAuthority()) && DocumentsContract.isDocumentUri(c, u)) {
                String tid = DocumentsContract.getTreeDocumentId(t), id = DocumentsContract.getDocumentId(u);
                String prefix = tid.endsWith(":") || tid.endsWith("/") ? tid : tid + "/";
                if (id.startsWith(prefix) && !id.contains("/../")) return true;
            }
        } catch (Exception ignored) { }
        if (!MediaStore.AUTHORITY.equals(u.getAuthority())) return false;
        try (Cursor k = c.getContentResolver().query(u, new String[]{MediaStore.MediaColumns.RELATIVE_PATH}, null, null, null)) {
            if (k == null || !k.moveToFirst()) return false;
            String rp = k.getString(0);
            return rp != null && rp.matches("^(Documents/aGoldenApps|Documents|Download|Pictures|Movies|Music|DCIM)/" + APP + "/.*");
        } catch (Exception e) { return false; }
    }

    /* ---------------------------------------------------------------- the files already saved, and moving them */

    static boolean isDoc(Context c, Uri u) { return u != null && DocumentsContract.isDocumentUri(c, u); }
    static void drop(Context c, Uri item) {
        try { if (isDoc(c, item)) DocumentsContract.deleteDocument(c.getContentResolver(), item); else c.getContentResolver().delete(item, null, null); }
        catch (Exception ignored) { }
    }
    private static Uri root(Uri t) { return DocumentsContract.buildDocumentUriUsingTree(t, DocumentsContract.getTreeDocumentId(t)); }

    /** one file the app saved: `sub` is its sub-folder inside the app's folder ("" or "Exports/"); `home`: already in HOME */
    static final class Item { Uri uri; String name, mime, sub; boolean home; }

    /** What this app saved through MediaStore in its folders (Documents/aGoldenApps/<App>, Documents/<App>, Download/<App>…).
     *  Android shows an app only its own files there, so nothing anyone else put in those folders is listed. */
    static List<Item> saved(Context c) {
        List<Item> out = new ArrayList<>();
        Uri files = MediaStore.Files.getContentUri("external");
        String[] tops = {"Documents/aGoldenApps", "Documents", "Download", "Pictures", "Movies", "Music", "DCIM"};
        StringBuilder sel = new StringBuilder();
        String[] args = new String[tops.length];
        for (int i = 0; i < tops.length; i++) { sel.append(i == 0 ? "" : " OR ").append(MediaStore.MediaColumns.RELATIVE_PATH).append(" LIKE ?"); args[i] = tops[i] + "/" + APP + "/%"; }
        try (Cursor k = c.getContentResolver().query(files, new String[]{MediaStore.MediaColumns._ID, MediaStore.MediaColumns.DISPLAY_NAME, MediaStore.MediaColumns.MIME_TYPE, MediaStore.MediaColumns.RELATIVE_PATH}, sel.toString(), args, null)) {
            while (k != null && k.moveToNext()) {
                Item it = new Item();
                it.uri = ContentUris.withAppendedId(files, k.getLong(0));
                it.name = k.getString(1);
                it.mime = k.getString(2);
                String rp = k.getString(3) == null ? "" : k.getString(3);
                int i = rp.indexOf("/" + APP + "/");
                it.home = rp.startsWith(HOME);
                it.sub = i >= 0 ? rp.substring(i + APP.length() + 2) : "";
                if (it.name != null) out.add(it);
            }
        } catch (Exception ignored) { }
        return out;
    }

    /** Once (pref `home2`), without a picked folder: the files this app saved in its older folders go to
     *  Documents/aGoldenApps/aGoldenSpecs (same sub-folders). One Android refuses to move stays where it is. Own thread. */
    static void moveHomeOnce(final Context c) {
        if (tree(c) != null || sp(c).getBoolean("home2", false)) return;
        new Thread(() -> {
            try {
                for (Item it : saved(c)) {
                    if (it.home) continue;
                    try {
                        ContentValues v = new ContentValues();
                        v.put(MediaStore.MediaColumns.RELATIVE_PATH, HOME + APP + (it.sub.isEmpty() ? "" : "/" + it.sub.replaceAll("/+$", "")));
                        c.getContentResolver().update(it.uri, v, null, null);
                    } catch (Exception ignored) { }
                }
                sp(c).edit().putBoolean("home2", true).apply();
            } catch (Exception ignored) { }
        }, "specs-savedir-home").start();
    }

    /** A sub-folder inside the picked folder, made when it isn't there yet. */
    private static Uri dirIn(ContentResolver cr, Uri tree, Uri parent, String name) throws Exception {
        String pid = DocumentsContract.getDocumentId(parent);
        try (Cursor k = cr.query(DocumentsContract.buildChildDocumentsUriUsingTree(tree, pid), new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME, DocumentsContract.Document.COLUMN_MIME_TYPE}, null, null, null)) {
            while (k != null && k.moveToNext())
                if (name.equals(k.getString(1)) && DocumentsContract.Document.MIME_TYPE_DIR.equals(k.getString(2))) return DocumentsContract.buildDocumentUriUsingTree(tree, k.getString(0));
        }
        return DocumentsContract.createDocument(cr, parent, DocumentsContract.Document.MIME_TYPE_DIR, name);
    }

    interface Progress { void at(int done, int total); }

    /** Moves this app's saved files (saved()) into the picked folder `to`: each is copied, then the original deleted.
     *  Returns how many moved; the names that failed go into `failed`. */
    static int move(Context c, Uri to, List<String> failed, Progress p) {
        ContentResolver cr = c.getContentResolver();
        List<Item> items = saved(c);
        int done = 0, n = 0;
        for (Item it : items) {
            Uri dest = null;
            try {
                String mime = it.mime == null ? "application/octet-stream" : it.mime;
                Uri parent = root(to);
                for (String part : it.sub.split("/")) if (!part.isEmpty()) parent = dirIn(cr, to, parent, part);
                final Uri folder = parent;
                List<String> names = childNames(cr, to, DocumentsContract.getDocumentId(folder));
                dest = DocumentsContract.createDocument(cr, folder, mime, unique(it.name, names::contains));
                if (dest == null) throw new Exception("no place");
                try (InputStream in = cr.openInputStream(it.uri); OutputStream os = cr.openOutputStream(dest)) {
                    if (in == null || os == null) throw new Exception("no stream");
                    byte[] buf = new byte[262144];
                    int r;
                    while ((r = in.read(buf)) != -1) os.write(buf, 0, r);
                }
                drop(c, it.uri);
                done++;
            } catch (Exception e) {
                if (dest != null) drop(c, dest);
                failed.add(it.name);
            }
            if (p != null) p.at(++n, items.size());
        }
        return done;
    }

    /* ---------------------------------------------------------------- saveDirPick / saveDirReset: waiting for SaveDirActivity */

    private static CompletableFuture<JSONObject> pending;

    /** Opens SaveDirActivity (the folder picker, or with reset straight to its "move the files?" step) and waits for its
     *  answer: {dir, custom, moved} or {cancelled: true}. Runs on a background thread. Errors: "picker", "permission". */
    static JSONObject pick(Activity a, boolean reset) throws Exception {
        CompletableFuture<JSONObject> f = new CompletableFuture<>();
        synchronized (SaveDir.class) {
            if (pending != null) pending.complete(new JSONObject().put("cancelled", true));       // an older pick still waiting
            pending = f;
        }
        a.runOnUiThread(() -> {
            try { a.startActivity(new Intent(a, SaveDirActivity.class).putExtra("reset", reset)); }
            catch (Exception e) { f.completeExceptionally(new Exception("picker")); }
        });
        try { return f.get(); }
        catch (ExecutionException e) { throw e.getCause() instanceof Exception ? (Exception) e.getCause() : new Exception("picker"); }
        finally { synchronized (SaveDir.class) { if (pending == f) pending = null; } }
    }

    /** SaveDirActivity's answer to the waiting pick (nothing waiting: nothing happens). */
    static void answer(JSONObject result) {
        CompletableFuture<JSONObject> f;
        synchronized (SaveDir.class) { f = pending; }
        if (f != null) f.complete(result);
    }
    static void fail(String code) {
        CompletableFuture<JSONObject> f;
        synchronized (SaveDir.class) { f = pending; }
        if (f != null) f.completeExceptionally(new Exception(code));
    }
    /** Remembers the folder (null: the default) and lets go of the one picked before. */
    static void use(Context c, Uri to, Uri from) {
        sp(c).edit().putString("tree", to == null ? "" : to.toString()).apply();
        if (from != null && !from.equals(to)) {
            try { c.getContentResolver().releasePersistableUriPermission(from, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); } catch (Exception ignored) { }
        }
    }
}
