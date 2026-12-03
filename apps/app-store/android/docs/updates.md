# Android installs and updates

How the Android app installs APKs, uses root, and checks for updates in the background. The bridge calls that start these are in [host-bridge.md](../../svelte-app/docs/host-bridge.md).

## Seeing installed apps

`Hub.installedVersion` asks `PackageManager` for each catalog entry's `package`. Since Android 11, an app can only see packages it declares, so every Android package in [catalog.json](../../svelte-app/docs/catalog.md) must also be listed under `<queries>` in [AndroidManifest.xml](../app/src/main/AndroidManifest.xml). Otherwise it always shows as not installed.

## `install` without root

[MainActivity](../app/src/main/java/com/agolden/hub/MainActivity.java) `install(key, all)`:

1. Without "install unknown apps" permission, open that settings screen and fail with a hint to tap again.
2. Take the APK URL, SHA-256 and size from the cached GitHub answer (a check must have run; an answer without a SHA-256 is refused). Download it with the build's token, if any; the redirect to GitHub's file host must be https and is followed without the token. The APK is used only when its size and SHA-256 match (`Hub.download`), also for root installs.
3. Stream it into a `PackageInstaller` session (`setRequireUserAction(NOT_REQUIRED)` on Android 12+, so updates of apps this app installed need no prompt), reporting `hubProgress` as it goes, then commit.
4. Wait up to 3 minutes for the session result broadcast, or for the package's `lastUpdateTime` to change (in case the broadcast is lost), so "Update all" installs one app at a time. aGoldenHub's own update doesn't wait: Android restarts it.

## Root

With Settings → root on (`root` preference; turning it on runs `su id` and fails unless it answers `uid=0`):

- `install` downloads to the cache folder and runs `pm install -r -S <size> -i <this package>` through `su`: no prompt, also for a first install. The command is killed after 2 minutes; success is judged by the package's `lastUpdateTime` or `Success` in the output (`Hub.rootInstall`).
- `uninstall` asks in the app's own dialog, then `pm uninstall [-k] --user 0`. Without root, Android's uninstall screen asks.
- `running` lists running aGolden apps (`pidof`). `stop` runs `am stop-app` (Android 14+; falls back to `am force-stop`); `forceClose` asks in a dialog, then `am force-stop`. Without root, `running` is empty, `stop` fails with a hint, and `forceClose` opens the App info page.

## Background checks

- [CheckReceiver](../app/src/main/java/com/agolden/hub/CheckReceiver.java) is a non-exported receiver that accepts only its `"check"` alarm action and the `BOOT_COMPLETED` and `MY_PACKAGE_REPLACED` system actions. Its one-shot `AlarmManager` alarm is re-armed on every wake-up, every 3 h (`Hub.CHECK_EVERY`). It is armed when the Activity starts or `notify` is turned on, and again on `BOOT_COMPLETED` and `MY_PACKAGE_REPLACED`. With neither `notify` nor `auto` on it does nothing and stops re-arming.
- With `notify` on (and not auto-updating): ask GitHub, then `tell()` posts one notification listing apps with a newer version. Each version is announced once (`told_<key>`); the notification is cleared once nothing has an update. `status` calls `tell()` too.
- With root and `auto` on: schedule [UpdateJob](../app/src/main/java/com/agolden/hub/UpdateJob.java) (any network, within 15 minutes). It asks GitHub, installs every update with root (`Hub.autoUpdate`, aGoldenHub last because replacing it ends the run), posts "N apps were updated", and announces whatever is still out of date.

The comparison that decides "has an update" is `Versions.cmp` ([@agoldenhub/android-shared](../../../../packages/android-shared/README.md)), which must match the desktop's ([contract.md](../../svelte-app/docs/contract.md#updatable)).

## Permissions

| Permission                                            | Why                                                                  |
| ----------------------------------------------------- | -------------------------------------------------------------------- |
| `INTERNET`                                            | GitHub API and release downloads                                     |
| `REQUEST_INSTALL_PACKAGES`, `REQUEST_DELETE_PACKAGES` | install and uninstall without root                                   |
| `POST_NOTIFICATIONS`                                  | update notifications (asked when `notify` is turned on, Android 13+) |
| `PACKAGE_USAGE_STATS`                                 | sort apps by use (the user grants usage access)                      |
| `RECEIVE_BOOT_COMPLETED`                              | re-arm the check alarm after a reboot                                |
