# Android architecture

How aGoldenSpecs's Android app is built. It follows [aGoldenNoise's Android app](../../../golden-noise/android/README.md) and [aGoldenHub's](../../../app-store/android/docs/architecture.md) where they do the same thing (loading the page, `HUBA`, `AGDanger`, `agAndroid`, Back, the vault, updates). Classes are in [app/src/main/java/com/agolden/goldenspecs/](../app/src/main/java/com/agolden/goldenspecs/); `Page`, `Danger`, `Updates`, `Vault` and `Net` are the shared [android-kit](../../../../packages/android-kit/README.md)'s.

## Keeping existing installs

The app updates the released aGoldenSpecs in place. These are that app's and stay as they are:

| What                                                  | Why                                                                                       |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| application id `com.agolden.specs.public`, min SDK 29 | Android's identity for the app; a new id is a second app                                  |
| release key alias `agoldenpublic`                     | Android installs an update only when it is signed with the same key                       |
| page address `file:///android_asset/index.html`       | the WebView keeps `localStorage` per origin: another address starts the page with no data |
| Keystore alias `agvault`, SharedPreferences `agvault` | the Claude key the released app kept (`agc.key`) is still read                            |
| SharedPreferences `agsavedir`, keys `tree`, `home2`   | a folder picked in the released app is still used; the one-time move isn't repeated       |
| GitHub repo `SirGoldenTaco/agoldenspecs-public`, asset `aGoldenSpecs.apk` | where the updater looks                                       |

## Loading the page

- [app/build.gradle](../app/build.gradle) reads `../../svelte-app/build` as the APK's assets.
- [MainActivity](../app/src/main/java/com/agolden/goldenspecs/MainActivity.java) creates a WebView with JavaScript and DOM storage on, file and content access off (the assets still load), focusable for TV remotes, and loads `file:///android_asset/index.html`. Any other link opens in the system browser.
- Calls into the page before `onPageFinished` are queued and run once it has loaded (except `hubDone`): the kit's `Page`.
- At start, `SaveDir.moveHomeOnce` moves the files the released app saved in its older folders (below).

## Bridges

The names, arguments and answers are in [host-bridge.md](../../svelte-app/docs/host-bridge.md); this is how Android implements them.

| Interface   | Class                                                                   | Notes                                                                                                                                                                                                                                                                                           |
| ----------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HUBA`      | `MainActivity.Bridge`                                                   | `call(name, argsJson, id)` runs `handle(name, args)` on a cached thread pool (never the UI thread: `scan` takes seconds and `saveDirPick` waits for the user, while other calls still answer), then `window.hubDone(id, ok, json)`. An exception becomes `ok = false` with `{ error: code }`; unknown names throw `Not found`. Only the app's own page (`file:///android_asset/`) may call. |
| `AGDanger`  | [kit Danger.java](../../../../packages/android-kit/src/main/java/com/agolden/kit/Danger.java) | `info()` / `run(action)`, the same as aGoldenNoise's: asks again in a dialog the app draws; uninstalling offers to delete the files the app saved (`Documents/aGoldenApps/aGoldenSpecs` and its older folders; never a folder the user picked).                                                     |
| `agAndroid` | the kit's `Page.theme()`                                                | `theme("name\|colour")`: status and navigation bars take the page's background (AMOLED black included), with dark icons in Light                                                                                                                                                              |

The released page's `AndroidNative`, `AGSaveDir` and `agVault` objects and its `__nativeCb` / `__updateProgress` / `agSaveDirChanged` / `goBack` callbacks are gone: everything goes through `HUBA` calls.

### The calls

| Call                           | What `handle` does                                                                                                                                                                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `info`                         | `{ version: versionName, platform: 'android', canShow: false, canShare: true }`                                                                                                                                                            |
| `scan`                         | `Specs.collect`: the report (below)                                                                                                                                                                                                        |
| `saveFile`                     | decodes `b64` (bad base64: `write`), `SaveDir.save`: `{ path: the folder for people, name: the file's name, uri }`; a taken name gets ` (2)`, ` (3)`…                                                                                     |
| `openFile` / `shareFile`       | `{ uri, mime }`: `SaveDir.owns` must accept the URI (else `not-allowed`), then Android's "Open with" chooser (`ACTION_VIEW`) or share sheet (`ACTION_SEND` with `EXTRA_STREAM`), with read permission granted to the app picked            |
| `saveDirGet`                   | `{ dir, custom }`                                                                                                                                                                                                                          |
| `saveDirPick` / `saveDirReset` | starts `SaveDirActivity` and waits for its answer: `{ dir, custom, moved }` (`moved`: how many files moved) or `{ cancelled: true }`; errors `picker` (no folder picker), `permission` (Android didn't let the app keep the folder)       |
| `httpPost`                     | `Net.postToClaude`: only `https://api.anthropic.com/` (else `not-allowed`), no redirects; `{ status, body }`; `network`                                                                                                                    |
| `vaultGet` / `vaultSet`        | `Vault`: AES-GCM with a Keystore key, kept in `agvault`; `safe: false` when only kept in memory while the app runs                                                                                                                        |
| `updateCheck`                  | `Updates.check`: the latest release of `SirGoldenTaco/agoldenspecs-public` (with `UPDATE_TOKEN` when built with one): `{ available, latest, current }`; `network`, `http-<status>`                                                       |
| `updateInstall`                | `Updates.install`: without "install unknown apps" opens that setting and fails `permission`; downloads `aGoldenSpecs.apk` into a PackageInstaller session, `window.updateProgress(pct)` as it goes, then Android asks to install; `no-asset`, `network`, `write` |

### Java calling the page

With `evaluateJavascript`, queued until the page has loaded: `hubDone(id, ok, json)`, `updateProgress(pct)`, and `agBack()` on the Back key (when it answers `false`, the app goes to the background).

## The collector (`scan`)

[Specs.java](../app/src/main/java/com/agolden/goldenspecs/Specs.java) builds the wire shape `WireReport` ([contract/report.ts](../../svelte-app/src/lib/contract/report.ts)): `device` (`name` from Settings → device name or maker + model, `kind` Android phone / tablet / TV, `os`, `maker`, `model`) and the sections below, each part with `lvl` 1–3 and fields `[label, value, lvl]`. Each section is read in its own `try`: one that fails is left out. Nothing reads serial numbers or MAC addresses.

| Section id | Icon            | From                                                                                                                       |
| ---------- | --------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `system`   | `phone` / `tv`  | `Build`, system features (fingerprint, NFC, IR, mobile network)                                                            |
| `cpu`      | `cpu`           | `Build.SOC_*` (Android 12+), `/proc/cpuinfo`, `cpufreq` per core; a table of known SoC part numbers and Arm core ids       |
| `gpu`      | `gpu`           | an off-screen EGL / OpenGL ES 2 context (renderer, vendor, version), the Vulkan feature version                            |
| `ram`      | `ram`           | `ActivityManager.MemoryInfo`, rounded up to the sold size; `ro.boot.ddr_type`; zRAM size                                  |
| `storage`  | `disk`          | `StatFs` of `/data` (sold size, UFS / eMMC), removable volumes                                                             |
| `display`  | `display`       | each `Display`: modes, refresh rates, size, HDR types, wide colour, density                                                |
| `battery`  | `battery`       | the sticky battery broadcast, the hidden `PowerProfile` capacity, cycle count (Android 14+)                               |
| `camera`   | `camera`        | `CameraManager`: megapixels, 35 mm-equivalent lens, aperture, OIS, flash                                                   |
| `net`      | `net`           | Wi-Fi standard and bands (`ACCESS_WIFI_STATE`), Ethernet, Bluetooth, mobile network, NFC, UWB                              |
| `audio`    | `audio`         | output devices, surround encodings, spatial audio                                                                          |
| `media`    | `media`         | hardware video decoders (AV1, HEVC, VP9, H.264, Dolby Vision) and their largest size                                      |
| `sensor`   | `sensor`        | `SensorManager`                                                                                                            |
| `os`       | `android`       | Android version, security patch, skin, build, kernel, Play system update, uptime                                           |
| `root`     | `board`         | only on a rooted phone, below                                                                                              |

### Root readings

When an `su` binary or root manager folder is found, `rootRead` starts `su` and pipes a read-only shell script into it (`cat` of `/sys` battery, thermal and UFS/eMMC health files, `getprop`, `ls`, `blockdev --getsize64`, the root manager's version). The root manager (Magisk, KernelSU, APatch) asks the user first: refused, or no answer within 8 s (a watchdog thread destroys the shell), gives nothing and the section is left out. Otherwise it adds battery wear, storage wear, temperatures and the system layout (root manager, slot, verified boot state, SELinux, partitions). Nothing is written.

## The save folder

[SaveDir.java](../app/src/main/java/com/agolden/goldenspecs/SaveDir.java), [SaveDirActivity.java](../app/src/main/java/com/agolden/goldenspecs/SaveDirActivity.java).

- **Default:** `Documents/aGoldenApps/aGoldenSpecs`, written through MediaStore (the Files collection, `IS_PENDING` while writing), so no storage permission is needed. If that insert is refused, `Download/aGoldenSpecs` (Downloads collection).
- **Older folders:** the released app saved into `Download/aGoldenSpecs` (and older kit versions `Documents/aGoldenSpecs`). Once (`home2`), with no picked folder, `moveHomeOnce` moves this app's files from those to the default; a file Android refuses to move stays, and while one is left that folder stays in use (`place`).
- **A picked folder:** `saveDirPick` opens `ACTION_OPEN_DOCUMENT_TREE`; the tree's read/write permission is persisted and its URI kept as `tree`. New files are created in it with `DocumentsContract.createDocument`; if it is gone (SD card out), the default is used. `dir` shows it as its path (`SD card <id>: <path>` off the phone's own storage).
- **Moving:** only when leaving the default folder for a picked one, and only if the app has saved files there, the app asks "Move the files too?"; yes copies each into the picked folder (same sub-folders) and deletes the original. From a picked folder nothing moves (`saveDirReset` or another pick just switches): what's in a folder the user picked is the user's.
- **`openFile` / `shareFile`** accept only a document inside the current picked tree, or a MediaStore file whose path is one of the app's folders (`…/aGoldenSpecs/`).

## Stored preferences

| File       | Key       | What                                                                           |
| ---------- | --------- | ------------------------------------------------------------------------------ |
| `agvault`  | any       | base64 of a 12-byte IV + AES-GCM ciphertext; the page keeps the Claude key as `agc.key` |
| `agsavedir`| `tree`    | the picked folder's tree URI, `""` for the default                             |
| `agsavedir`| `home2`   | `true` once the older folders were moved                                       |
| `agsavedir`| `top`, `msg` | written by the released app only (its default top folder, a note for its Settings card); nothing reads them |

The page's own settings live in the WebView's `localStorage`. `allowBackup` is off (it was on in the released app): the vault's key can't leave the phone's Keystore, so a backup of `agvault` couldn't be read anyway.

## Permissions

| Permission                 | For                                                                 |
| -------------------------- | ------------------------------------------------------------------- |
| `INTERNET`                 | `httpPost` (Claude), the update check and download                  |
| `ACCESS_WIFI_STATE`        | the Wi-Fi adapter's standard, bands and link speed in the report    |
| `REQUEST_INSTALL_PACKAGES` | `updateInstall`                                                     |
| `REQUEST_DELETE_PACKAGES`  | Settings → Danger zone → Uninstall                                  |

`uses-feature` entries (touchscreen, leanback, Wi-Fi, camera, all `required="false"`) and the `LEANBACK_LAUNCHER` category with `@drawable/banner` let it install and show on Android TV / Google TV. The released app's androidx `FileProvider` (and `res/xml/file_paths.xml`) is gone: it only handed the downloaded APK to the installer, which `PackageInstaller` now does directly.
