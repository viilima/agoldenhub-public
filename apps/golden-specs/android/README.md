# @agoldenhub/golden-specs-android (apps/golden-specs/android)

aGoldenSpecs for Android (phones, tablets, Android TV / Google TV): one Activity with a WebView that shows the [svelte-app](../svelte-app/README.md) page, plus the Java side of its calls: the hardware collector (`scan`, with extra readings on a rooted phone when the user allows it), saving reports into the save folder, the folder picker, the Claude key in the Android Keystore, `httpPost` to the Claude API, the app's own updates and the Danger zone. Plain Java, no AndroidX, no Gradle wrapper. Min SDK 29 (Android 10), target SDK 34.

It replaces the released aGoldenSpecs app in place, so its identity is the released app's and must not change: application id `com.agolden.specs.public`, min SDK 29, the release key (alias `agoldenpublic`), the page address `file:///android_asset/index.html` (it holds the page's `localStorage`), the `agvault` Keystore alias and SharedPreferences (the Claude key, `agc.key`), and the `agsavedir` SharedPreferences (the picked save folder). What each of these is: [docs/architecture.md](docs/architecture.md#keeping-existing-installs). The Java package and Gradle `namespace` are `com.agolden.goldenspecs` (the released one was `com.agolden.specs`; nothing on the phone keeps the class names).

The npm workspace depends on the svelte-app so turbo builds it first; [app/build.gradle](app/build.gradle) reads `../../svelte-app/build` as the APK's assets.

## Build

Needs JDK 17, Gradle 8 on `PATH` and an Android SDK, as for [aGoldenHub's Android app](../../app-store/android/README.md#build); [docs/android-testing.md](../../../docs/android-testing.md) pins them (`nix/android`) and tries the app in an emulator (`nix/android/try-app.sh golden-specs`).

| Command                                                       | What                                                  |
| ------------------------------------------------------------- | ----------------------------------------------------- |
| `npx turbo run apk --filter=@agoldenhub/golden-specs-android` | release APK in `app/build/outputs/apk/release/`       |
| `gradle -p apps/golden-specs/android :app:assembleDebug`      | debug APK (the SDK's debug key; build the page first) |

| Environment variable             | Used for                                                                      |
| -------------------------------- | ----------------------------------------------------------------------------- |
| `KS_PATH`, `KS_PASS`, `KS_ALIAS` | release signing key (default path `app/release.jks`, alias `agoldenpublic`)   |
| `GITHUB_RUN_NUMBER`              | `versionCode` and `versionName` `1.<n>` (defaults `1` / `1.1`)                |
| `UPDATE_TOKEN`                   | optional GitHub token for the update check and download (`BuildConfig`)       |

A release must be signed with the released app's key and have a higher `versionCode` than its last release, or Android refuses it as an update.

## Source

In [app/src/main/java/com/agolden/goldenspecs/](app/src/main/java/com/agolden/goldenspecs/), each file's header saying where it was copied or ported from, and in the [android-kit](../../../packages/android-kit/README.md) library (`com.agolden.kit`, included as `:kit` by [settings.gradle](settings.gradle)), the classes every aGolden Android app shares. What this app passes the kit: its GitHub repository and name for `Updates`, and its `BuildConfig.VERSION_NAME` / `UPDATE_TOKEN`.

| File                                                                                    | What                                                                                                      |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| [MainActivity.java](app/src/main/java/com/agolden/goldenspecs/MainActivity.java)       | the WebView, the `HUBA` call handler, `openFile` / `shareFile`; Back key and bar colours through the kit's `Page` |
| [Specs.java](app/src/main/java/com/agolden/goldenspecs/Specs.java)                     | `scan`: the hardware collector and the root readings                                                      |
| [SaveDir.java](app/src/main/java/com/agolden/goldenspecs/SaveDir.java)                 | the save folder: `saveFile`, `saveDirGet`, which files `openFile` / `shareFile` may touch, moving files   |
| [SaveDirActivity.java](app/src/main/java/com/agolden/goldenspecs/SaveDirActivity.java) | `saveDirPick` / `saveDirReset`: Android's folder picker and the "move the files?" question               |
| [kit Vault.java](../../../packages/android-kit/src/main/java/com/agolden/kit/Vault.java)                     | `vaultGet` / `vaultSet`: secrets encrypted with an Android Keystore key                                   |
| [kit Net.java](../../../packages/android-kit/src/main/java/com/agolden/kit/Net.java)                         | `httpPost`, only to `https://api.anthropic.com/`                                                          |
| [kit Updates.java](../../../packages/android-kit/src/main/java/com/agolden/kit/Updates.java)                 | `updateCheck` / `updateInstall`: the newest GitHub release and its APK through Android's PackageInstaller |
| [kit Danger.java](../../../packages/android-kit/src/main/java/com/agolden/kit/Danger.java)                   | `AGDanger`: Settings → Danger zone (reset / uninstall)                                                    |
| [AndroidManifest.xml](app/src/main/AndroidManifest.xml)                                 | permissions, the TV launcher entry and banner, the two activities                                         |
| [res/](app/src/main/res/)                                                               | the released launcher icon and TV banner, the window theme                                                |

## Docs

- [docs/architecture.md](docs/architecture.md): keeping existing installs, loading the page, the bridges and every call, the collector and root readings, the save folder, stored preferences, permissions
- The names between page and host: [svelte-app/docs/host-bridge.md](../svelte-app/docs/host-bridge.md)

Generated, git-ignored: `.gradle/`, `build/`, `app/build/`, `local.properties`.
