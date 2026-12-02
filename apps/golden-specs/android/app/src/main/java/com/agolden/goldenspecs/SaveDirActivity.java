package com.agolden.goldenspecs;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.DocumentsContract;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/* saveDirPick / saveDirReset (host-bridge.md): a see-through Activity that opens Android's folder picker, asks whether the
 * files already saved come along, moves them, remembers the folder and answers the waiting call (SaveDir.pick) with
 * {dir, custom, moved} (moved: how many files moved) or {cancelled: true}.
 * Ported from the released aGoldenSpecs's SaveDirActivity.java (the aGolden kit's shared file; github.com/SirGoldenTaco/
 * agoldenspecs-public, android/…/SaveDirActivity.java): the same picker, question and progress dialog. Changed: it answers
 * the call instead of telling the page through agSaveDirChanged; only this app's own files in the default folder are
 * ever offered for moving (from a folder the user picked, nothing moves, as the README promises; the released one moved
 * everything in it); the question names the right default folder (it said Download/<App>, files go to
 * Documents/aGoldenApps/<App>); and leaving the Activity any other way answers {cancelled: true}, so the call never hangs. */
public class SaveDirActivity extends Activity {
    private static final int PICK = 7;
    private Uri from;
    private boolean answered;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        from = SaveDir.tree(this);
        if (b != null) return;          // recreated while the picker is open: its answer still comes to onActivityResult
        if (getIntent().getBooleanExtra("reset", false)) { chosen(null); return; }
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
        if (from != null) i.putExtra(DocumentsContract.EXTRA_INITIAL_URI, from);
        try { startActivityForResult(i, PICK); } catch (Exception e) { fail("picker"); }
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != PICK) return;
        if (res != RESULT_OK || data == null || data.getData() == null) { cancelled(); return; }
        Uri t = data.getData();
        try { getContentResolver().takePersistableUriPermission(t, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); }
        catch (Exception e) { fail("permission"); return; }
        chosen(t);
    }

    @Override protected void onDestroy() {
        if (isFinishing() && !answered) { answered = true; SaveDir.answer(cancelledJson()); }
        super.onDestroy();
    }

    /** to == null: back to the default folder. Only a move away from the default folder can take files along. */
    private void chosen(final Uri to) {
        if (to == null || from != null || to.equals(from)) { save(to, 0); return; }
        new Thread(() -> {
            final int n = SaveDir.saved(this).size();
            runOnUiThread(() -> {
                if (isFinishing()) return;
                if (n == 0) { save(to, 0); return; }
                new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                        .setTitle("Move the files too?")
                        .setMessage("Move the " + n + " file" + (n > 1 ? "s" : "") + " already saved in " + SaveDir.place(this) + " to " + SaveDir.labelOf(to)
                                + "?\n\nNot moving them leaves them where they are; only new files go to the new folder.")
                        .setPositiveButton("Move them", (d, w) -> moveThen(to))
                        .setNegativeButton("Leave them", (d, w) -> save(to, 0))
                        .setOnCancelListener(d -> save(to, 0))
                        .show();
            });
        }, "specs-savedir-count").start();
    }

    private void moveThen(final Uri to) {
        final AlertDialog busy = new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                .setTitle("Moving the files…").setMessage("Starting…").setCancelable(false).show();
        new Thread(() -> {
            List<String> failed = new ArrayList<>();
            int moved = SaveDir.move(this, to, failed, (done, total) -> runOnUiThread(() -> busy.setMessage(done + " of " + total)));
            runOnUiThread(() -> {
                try { busy.dismiss(); } catch (Exception ignored) { }
                save(to, moved);
            });
        }, "specs-savedir-move").start();
    }

    private void save(Uri to, int moved) {
        SaveDir.use(this, to, from);
        JSONObject out;
        try { out = SaveDir.state(this).put("moved", moved); } catch (Exception e) { out = new JSONObject(); }
        answered = true;
        SaveDir.answer(out);
        finish();
    }

    private void cancelled() { answered = true; SaveDir.answer(cancelledJson()); finish(); }
    private void fail(String code) { answered = true; SaveDir.fail(code); finish(); }
    private static JSONObject cancelledJson() {
        try { return new JSONObject().put("cancelled", true); } catch (Exception e) { return new JSONObject(); }
    }
}
