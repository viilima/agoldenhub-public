# @agoldenhub/app-store-android

The Android app: one Activity with a WebView that shows the page from [apps/app-store/svelte-app](../svelte-app/README.md), plus the Java side of its buttons (installed versions, GitHub releases, APK installs, root installs, update notifications). Plain Java, no AndroidX, no Gradle wrapper. Package `com.agolden.hub.public`, min SDK 29, target SDK 34.

The npm workspace exists so turbo builds `@agoldenhub/app-store-svelte-app` before the APK (it is a `devDependency`); Gradle reads `../../svelte-app/build` (from `app/`) as the APK's assets, and compiles the Java every aGolden Android app shares, [@agoldenhub/android-shared](../../../packages/android-shared/README.md), with its own.

## Build

`npm run apk` runs [nix/android/apk.mjs](../../../nix/android/apk.mjs): with JDK 17 and an Android SDK already set up (`ANDROID_HOME`), Gradle runs as is; otherwise it runs inside the pinned toolchain, `nix develop ./nix/android#build` (JDK 17, Gradle 9, SDK 34: [docs/android-testing.md](../../../docs/android-testing.md)), so a machine with Nix needs nothing else. It prints why it chose the pinned one. `AGOLDEN_APK_TOOLCHAIN=nix` always uses it (CI does, so a build never depends on the runner), `=here` never does. With the release key (`KS_PATH` or `app/release.jks`, and `KS_PASS`) it builds the signed release APK; without it, it warns and builds a **debug** APK signed with the SDK's debug key, which installs on a test phone but not over a copy from GitHub.

```sh
npm run deps    # repo root, optional: download the Gradle plugins first (`gradle :app:dependencies`)
npm run apk     # repo root: turbo builds types + ui, then the APK
# → apps/app-store/android/app/build/outputs/apk/release/app-release.apk (with the key)
# → apps/app-store/android/app/build/outputs/apk/debug/app-debug.apk     (without it)
```

| Environment variable             | Used for                                                                    |
| -------------------------------- | --------------------------------------------------------------------------- |
| `KS_PATH`, `KS_PASS`, `KS_ALIAS` | release signing key (default path `app/release.jks`, alias `agoldenpublic`) |
| `GITHUB_RUN_NUMBER`              | `versionCode` (default `1`); `versionName` is `version` in `package.json`   |
| `UPDATE_TOKEN`                   | optional GitHub token compiled into `BuildConfig.UPDATE_TOKEN`              |

Turbo passes these through (see [docs/monorepo.md](../../../docs/monorepo.md)). CI builds and signs the release APK: [desktop packaging → CI](../../../packages/desktop/docs/packaging.md#ci).

## Source

| File                                                                       | What                                                                                    |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [MainActivity.java](app/src/main/java/com/agolden/hub/MainActivity.java)   | the WebView, the `HUBA` call handler, APK installs (bridge, bars, Back: shared `Page`) |
| [Hub.java](app/src/main/java/com/agolden/hub/Hub.java)                     | app list from `catalog.json`, installed versions, GitHub, `status`, root helpers, usage |
| [CheckReceiver.java](app/src/main/java/com/agolden/hub/CheckReceiver.java) | alarm every 3 h: background check and notifications                                     |
| [UpdateJob.java](app/src/main/java/com/agolden/hub/UpdateJob.java)         | root + "update automatically": installs updates in the background                       |
| [app/build.gradle](app/build.gradle)                                       | SDK levels, signing, version, assets source and filter, the shared Java folder          |
| [AndroidManifest.xml](app/src/main/AndroidManifest.xml)                    | permissions, `<queries>` package list, receiver and job                                 |

`AGDanger` (`Danger.androidDialog`), the `HUBA` bridge, the downloads and installs and the version compare use classes from [@agoldenhub/android-shared](../../../packages/android-shared/README.md).

## Docs

- [docs/architecture.md](docs/architecture.md): loading the page, the bridges, `catalog.json`, `status`
- [docs/updates.md](docs/updates.md): installing APKs, root installs, background checks and auto-update
