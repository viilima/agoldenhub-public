# @agoldenhub/golden-timer-android (apps/golden-timer/android)

aGoldenTimer for Android: [MainActivity.java](app/src/main/java/com/agolden/goldentimer/MainActivity.java) shows the [svelte-app](../svelte-app/README.md) build in a WebView: [app/build.gradle](app/build.gradle) reads `../../svelte-app/build` as the APK's assets, and the npm workspace depends on the svelte-app so turbo builds it first. Package and application id: `com.agolden.goldentimer`.

Build needs JDK 17, Gradle and the Android SDK, as for [aGoldenHub's Android app](../../app-store/android/README.md), and a signing key: `KS_PATH` (default `app/release.jks`), `KS_PASS`, `KS_ALIAS` (default `goldentimer`).

| Command                                                  | What                                   |
| -------------------------------------------------------- | -------------------------------------- |
| `npx turbo run apk --filter=@agoldenhub/golden-timer-android` | release APK in `app/build/outputs/apk/release/` |

Generated, git-ignored: `.gradle/`, `build/`, `app/build/`, `local.properties`.
