# Android installs and updates

How the Android app installs APKs, uses root, and checks for updates in the background. The bridge calls that start these are in [host-bridge.md](../../svelte-app/docs/host-bridge.md).

## Seeing installed apps

`Hub.installedVersion` asks `PackageManager` for each catalog entry's `package`. Since Android 11, an app can only see packages it declares, so every Android package in [catalog.json](../../svelte-app/docs/catalog.md) must also be listed under `<queries>` in [AndroidManifest.xml](../app/src/main/AndroidManifest.xml). Otherwise it always shows as not installed.

## `install` without root

[MainActivity](../app/src/main/java/com/agolden/hub/MainActivity.java) `install(key, all)`:

1. Without "install unknown apps" permission, open that settings screen and fail with a hint to tap again.
2. `Hub.download`: take the APK URL from the cached GitHub answer (a check must have run) and download it, reporting `hubProgress`, into a new temporary file in the cache folder. The build's token, if any, is sent to GitHub only; the redirect to GitHub's file host is followed without it.
3. Copy the file into a `PackageInstaller` session (`setRequireUserAction(NOT_REQUIRED)` on Android 12+, so updates of apps this app installed need no prompt), delete it, then commit. The session result comes back to a receiver registered with the signature permission `<applicationId>.permission.INSTALL_RESULT` (declared in the manifest), so no other app can send it fake results.
4. Wait up to 3 minutes for the session result broadcast, or for the package's `lastUpdateTime` to change (in case the broadcast is lost), so "Update all" installs one app at a time. aGoldenHub's own update doesn't wait: Android restarts it.

## Root

With Settings → root on (`root` preference; turning it on runs `su id` and fails unless it answers `uid=0`):

- `install` downloads (`Hub.download`, a new temporary file each time), checks with `getPackageArchiveInfo` that the file is an APK of the expected package (otherwise it is deleted and nothing runs), and runs `pm install -r -S <size> -i <this package>` through `su`: no prompt, also for a first install. The command is killed after 2 minutes; success is judged by the package's `lastUpdateTime` or `Success` in the output (`Hub.rootInstall`). Download and install hold `Hub.INSTALL_LOCK`, so a tap in the page and the background auto-update never run at once.
- Every other `su` command (`Hub.su`) is stopped after 30 seconds and counts as no answer.
- `uninstall` asks in the app's own dialog, then `pm uninstall [-k] --user 0`. Without root, Android's uninstall screen asks.
- `running` lists running aGolden apps (`pidof`). `stop` runs `am stop-app` (Android 14+; falls back to `am force-stop`); `forceClose` asks in a dialog, then `am force-stop`. Without root, `running` is empty, `stop` fails with a hint, and `forceClose` opens the App info page.

## Background checks

- [CheckReceiver](../app/src/main/java/com/agolden/hub/CheckReceiver.java) is a one-shot `AlarmManager` alarm, re-armed on every wake-up, every 3 h (`Hub.CHECK_EVERY`). It is armed when the Activity starts or `notify` or `auto` is turned on, and again on `BOOT_COMPLETED` and `MY_PACKAGE_REPLACED`. The receiver is not exported (those system broadcasts still reach it) and ignores any other action. With neither `notify` nor `auto` on it does nothing and stops re-arming.
- With `notify` on (and not auto-updating): ask GitHub, then `tell()` posts one notification listing apps with a newer version. Each version is announced once (`told_<key>`); the notification is cleared once nothing has an update. `status` calls `tell()` too.
- With root and `auto` on: schedule [UpdateJob](../app/src/main/java/com/agolden/hub/UpdateJob.java) (any network, within 15 minutes). It asks GitHub, installs every update with root (`Hub.autoUpdate`; apps running right now are skipped until the next run; aGoldenHub last, and "N apps were updated" is posted before it because replacing it ends the run), posts "N apps were updated", and announces whatever is still out of date.

The comparison that decides "has an update" is `Hub.cmp`, which must match the desktop's ([contract.md](../../svelte-app/docs/contract.md#updatable)).

## Permissions

| Permission                                            | Why                                                                  |
| ----------------------------------------------------- | -------------------------------------------------------------------- |
| `INTERNET`                                            | GitHub API and release downloads                                     |
| `REQUEST_INSTALL_PACKAGES`, `REQUEST_DELETE_PACKAGES` | install and uninstall without root                                   |
| `POST_NOTIFICATIONS`                                  | update notifications (asked when `notify` is turned on, Android 13+) |
| `PACKAGE_USAGE_STATS`                                 | sort apps by use (the user grants usage access)                      |
| `RECEIVE_BOOT_COMPLETED`                              | re-arm the check alarm after a reboot                                |
