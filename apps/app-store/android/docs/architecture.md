# Android architecture

## Loading the page

- [app/build.gradle](../app/build.gradle) sets `sourceSets.main.assets.srcDirs = ['../../svelte-app/build']`: the APK's assets are the svelte-app build itself (`index.html`, `catalog.json`, …). Build the ui first; `npm run apk` does.
- `androidResources.ignoreAssetsPattern` extends AGP's default list to keep the desktop-only files (`admin-can.json`, `icon.png`, `*.ico`) out of the APK. Keep it in step when the ui build gains desktop-only files.
- [MainActivity](../app/src/main/java/com/agolden/hub/MainActivity.java) creates a WebView with JavaScript and DOM storage on, file and content access off (its own assets still load), and loads `file:///android_asset/index.html`. Any link outside `file:///android_asset/` opens in the system browser instead of the WebView; the `link` call opens only `http` / `https` addresses.
- Calls into the page before `onPageFinished` are queued and run once it has loaded (except `hubDone`).

## Bridges

The names, arguments and answers are in [host-bridge.md](../../svelte-app/docs/host-bridge.md); this is how Android implements them.

| Interface   | Class                                                           | Notes                                                                                                                                                                                                    |
| ----------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HUBA`      | `MainActivity.Bridge`                                           | `call(name, argsJson, id)` answers only the app's own page (`file:///android_asset/`, the address seen when it started loading; any other page's calls are dropped and logged). It runs `handle(name, args)` on a 3-thread pool, then calls `window.hubDone(id, ok, json)`. Any `Throwable` (an `Error` too) becomes `ok = false` with `{ error }`. Unknown names throw `Not found`. |
| `AGDanger`  | [Danger.java](../app/src/main/java/com/agolden/hub/Danger.java) | `info()` / `run(action)` answer synchronously in JSON. Only the app's own page may use it (its address parsed and compared part by part, `Danger.isOwnUrl`), and `run` asks again in Android's dialog. `uninstallAll` isn't offered.                                       |
| `agAndroid` | anonymous class in `MainActivity`                               | `theme("name\|colour")`: status and navigation bars take the page's background, with dark icons in Light                                                                                                 |

The Activity calls the page's functions with `evaluateJavascript`: `hubRefresh()` on `onResume` (versions may have changed in another app), `hubProgress(...)` during installs, and `agBack()` on the Back key (when it answers `false`, the app goes to the background).

## App list and `status`

- `Hub.apps()` reads `catalog.json` from the assets once and keeps the entries that have an `"android": { package, apk }` object ([catalog.md](../../svelte-app/docs/catalog.md)). `platforms` is `both` when the entry also has `win` or `linux`.
- `Hub.status(fresh)` builds the [status answer](../../svelte-app/docs/contract.md): installed version from `PackageManager`, newest release from the cached GitHub answers, usage from `UsageStatsManager` (needs usage access; read at most every 15 minutes), running apps (root only). GitHub, usage and running are fetched in parallel.
- GitHub is asked when `fresh`, or with notifications on when an app has no cached answer or the cache is older than 3 h. Answers are cached in the `hub` SharedPreferences (`latest`, `checkedAt`) with ETags, so unchanged releases cost nothing.
- Versions compare with `Hub.cmp`, the Java twin of `compareVersions` in [@agoldenhub/types](../../../../packages/types/src/versions.ts). Change both together.

## Settings and stored state

Everything lives in the `hub` SharedPreferences: `notify` ("Tell me about updates"), `root` (installs through `su`; turning it on runs `su id` first and fails if root is refused), `auto` (update automatically; needs `root`, cleared when `root` goes off), `latest` / `checkedAt` (GitHub cache), `told_<key>` (versions already announced). The page's own preferences live in the WebView's `localStorage` ([state.md](../../svelte-app/docs/state.md)).

How installs, background checks and auto-update work: [updates.md](updates.md).

## Update log

`Hub.log(line)` writes a timed line to `files/update-log.txt` (the last 500 lines are kept, trimmed through a synced temporary file) and to logcat. Its file is set by the first `Hub.prefs(context)`, which every way in calls (the page, `CheckReceiver`, `UpdateJob`). The page's `log` call (an error it couldn't show) and `updateLog` call (`{}` → `{ text }`, `{ note }`, `{ clear }`) use it; Settings shows it as on desktop. Nothing in it leaves the device.
