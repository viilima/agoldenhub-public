package com.agolden.hub;

import android.app.job.JobParameters;
import android.app.job.JobService;

import java.util.List;

/** Background run (root + "update automatically"): checks GitHub, installs what is new without asking, then says what it did. */
public class UpdateJob extends JobService {
    @Override
    public boolean onStartJob(final JobParameters p) {
        if (!(Hub.useRoot(this) && Hub.prefs(this).getBoolean("auto", false))) return false;   // only with "Update my apps automatically" on
        new Thread(() -> {
            try {
                Hub.fetchLatest(this);
                List<String> did = Hub.autoUpdate(this);
                CheckReceiver.updated(this, did);
                CheckReceiver.tell(this);            // anything that could not be updated is still announced
            } catch (Exception ignored) {
            } finally { jobFinished(p, false); }
        }, "auto-update").start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) { return false; }
}
