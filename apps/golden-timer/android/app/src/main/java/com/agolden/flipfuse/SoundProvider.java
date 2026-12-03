package com.agolden.flipfuse;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;

import java.io.File;
import java.io.FileNotFoundException;

/** Hands the alarm sound you picked to Android (read-only), so the alarm notification can play it in the background. */
public class SoundProvider extends ContentProvider {
    static final String FILE = "alarm_sound";

    static Uri uri(android.content.Context c, String tag) {
        return Uri.parse("content://" + c.getPackageName() + ".sound/" + tag);
    }

    @Override public boolean onCreate() { return true; }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        File f = new File(getContext().getFilesDir(), FILE);
        if (!f.exists()) throw new FileNotFoundException("no alarm sound");
        return ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override public String getType(Uri uri) { return "audio/*"; }
    @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) { return null; }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
