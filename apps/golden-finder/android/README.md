# @agoldenhub/golden-finder-android (apps/golden-finder/android)

aGoldenFinder for Android: [MainActivity.java](app/src/main/java/com/agolden/goldenfinder/MainActivity.java) shows the [svelte-app](../svelte-app/README.md) build in a WebView: [app/build.gradle](app/build.gradle) reads `../../svelte-app/build` as the APK's assets, and the npm workspace depends on the svelte-app so turbo builds it first. Package and application id: `com.agolden.goldenfinder`.

Build needs JDK 17, Gradle and the Android SDK, as for [aGoldenHub's Android app](../../app-store/android/README.md), and a signing key: `KS_PATH` (default `app/release.jks`), `KS_PASS`, `KS_ALIAS` (default `goldenfinder`).

| Command                                                  | What                                   |
| -------------------------------------------------------- | -------------------------------------- |
| `npx turbo run apk --filter=@agoldenhub/golden-finder-android` | release APK in `app/build/outputs/apk/release/` |

Generated, git-ignored: `.gradle/`, `build/`, `app/build/`, `local.properties`.
