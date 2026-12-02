# @agoldenhub/golden-noise-android (apps/golden-noise/android)

aGoldenNoise for Android: one Activity with a WebView that shows the [svelte-app](../svelte-app/README.md) build, plus the Java side of its calls (create the file, the Claude lookup, the encrypted key, updates, the Danger zone). Plain Java, no AndroidX, no Gradle wrapper, no libraries. Java package `com.agolden.goldennoise`; application id `com.agolden.noise.public` and signing alias `agoldenpublic`, the released app's, so it updates existing installs (and keeps their settings and stored key). Min SDK 26, target SDK 34.

The npm workspace depends on the svelte-app so turbo builds it first; [app/build.gradle](app/build.gradle) reads `../../svelte-app/build` as the APK's assets and the WebView loads `file:///android_asset/index.html`.

**Not built yet.** It was written on a machine without Gradle or the Android SDK: the Java was only type-checked with `javac` against the API 34 `android.jar`; no APK was made, nothing ran on a phone.

## Build

Needs JDK 17, Gradle 8.9 on `PATH` and an Android SDK (`ANDROID_HOME` or `local.properties`), as for [aGoldenHub's Android app](../../app-store/android/README.md).

```sh
npx turbo run apk --filter=@agoldenhub/golden-noise-android   # repo root: builds the svelte-app, then `gradle :app:assembleRelease`
# → apps/golden-noise/android/app/build/outputs/apk/release/app-release.apk
```

| Environment variable             | Used for                                                                                                             |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `KS_PATH`, `KS_PASS`, `KS_ALIAS` | release signing key (default path `app/release.jks`, alias `agoldenpublic`): the released app's key, or Android refuses the update |
| `GITHUB_RUN_NUMBER`              | `versionCode` and `versionName` `1.<n>`: must be above the released app's last run number                            |
| `UPDATE_TOKEN`                   | optional GitHub token compiled into `BuildConfig.UPDATE_TOKEN` for the update check and download                     |

## Source

Every call's arguments and answer: [host-bridge.md](../svelte-app/docs/host-bridge.md). The classes every aGolden Android app shares come from the [android-kit](../../../packages/android-kit/README.md) library (`com.agolden.kit`, included as `:kit` by [settings.gradle](settings.gradle)): `Page` (the queue into the page, `hubDone` answers, Back, `agAndroid` bar colours), `Danger`, `Updates`, `Vault`, `Net`. What this app passes in: its GitHub repository and name for `Updates`, and its `BuildConfig.VERSION_NAME` / `UPDATE_TOKEN`.

| File (in `app/src/main/java/com/agolden/goldennoise/`) | What                                                                                                                                                                                                       |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MainActivity.java](app/src/main/java/com/agolden/goldennoise/MainActivity.java) | the WebView (JavaScript and DOM storage on, file access off but for the app's assets), `HUBA` (`call` runs on a background thread, answers through `window.hubDone`; only for the app's own page), the call table; `agAndroid.theme` and Back → `window.agBack()` through the kit's `Page` |
| [SaveFile.java](app/src/main/java/com/agolden/goldennoise/SaveFile.java)         | `saveBegin` … `saveEnd`, `saveCancel`: Android's "create document" picker, the pieces, writing the block `times` times (`window.saveProgress`), error codes `full` / `toobig` / `write` / `open` / `picker` |
| [kit Net.java](../../../packages/android-kit/src/main/java/com/agolden/kit/Net.java)                   | `httpPost`: only `https://api.anthropic.com/`, no redirects                                                                                                                                                 |
| [kit Vault.java](../../../packages/android-kit/src/main/java/com/agolden/kit/Vault.java)               | `vaultGet` / `vaultSet`: AES-GCM with a key in the Android Keystore, in the `agvault` SharedPreferences (the released app's format)                                                                       |
| [kit Updates.java](../../../packages/android-kit/src/main/java/com/agolden/kit/Updates.java)           | `updateCheck` / `updateInstall`: the newest release of `SirGoldenTaco/agoldennoise-public`, its `aGoldenNoise.apk` into a PackageInstaller session (`window.updateProgress`)                             |
| [kit Danger.java](../../../packages/android-kit/src/main/java/com/agolden/kit/Danger.java)             | `AGDanger`: Settings → Danger zone (reset / uninstall), asked once more in the app's own pop-up                                                                                                             |
| [AndroidManifest.xml](app/src/main/AndroidManifest.xml)                          | permissions: `INTERNET`, `REQUEST_INSTALL_PACKAGES` (updates), `REQUEST_DELETE_PACKAGES` (Danger zone uninstall); backups off                                                                             |
| `app/src/main/res/`                                                              | the launcher icon (the released app's) and the black theme shown before the page paints                                                                                                                    |

Generated, git-ignored: `.gradle/`, `build/` (the kit builds into `build/kit/`), `app/build/`, `local.properties`.
