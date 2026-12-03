# @agoldenhub/android-shared

The Java every aGolden Android app shares, in the package `com.agolden.shared`. There is no library to build: each app's `app/build.gradle` adds this folder to its own Java sources, so the classes compile into each APK as if they were the app's own (no AAR, no extra Gradle dependency):

```groovy
sourceSets { main { assets.srcDirs = ['../../svelte-app/build']; java.srcDirs += '../../../../packages/android-shared/src/main/java' } }
```

The npm workspace exists so turbo knows about it: every `apps/*/android` lists it as a `devDependency`, so `--affected` and `--filter=...` reach the Android apps when a file here changes. The `apk` task is never cached, so a build always compiles the current files. `turbo gen app` gives new apps both lines.

## What it holds

All in [src/main/java/com/agolden/shared/](src/main/java/com/agolden/shared/).

| Class                                                      | What                                                                                                                                                                                                                                                                            |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Page](src/main/java/com/agolden/shared/Page.java)         | the WebView side: `js()` (queued until the page has loaded, `hubDone` answers at once), `huba()` (the `HUBA` bridge), `themeBridge()` (`agAndroid`, the bars take the page's colours), `client()` (links out to the browser), `back()`, `toast()`                               |
| [Danger](src/main/java/com/agolden/shared/Danger.java)     | `AGDanger`: Settings → Danger zone (reset / uninstall). `Danger.isOwnUrl` parses an address and compares it part by part. `new Danger(a, web)`: the app's own pop-up with the "saved files" box; `Danger.androidDialog(a, web)`: Android's dialog, no box (aGoldenHub)          |
| [Http](src/main/java/com/agolden/shared/Http.java)         | `readAll()`, `get()` (no redirects, timeouts, Bearer token), `follow()` (one redirect, https only, a new connection without the token that follows no further redirect: GitHub's file host never gets it)                                                                       |
| [Apk](src/main/java/com/agolden/shared/Apk.java)           | installing a downloaded APK: `copy()` with percentages (optionally a size limit and a digest), `hex()`, `writeChecked()` (exactly the size and SHA-256 the release lists), `session()`, `write()`, `commit()` (PackageInstaller), `listen()` for Android's answer, `wrongKey()` |
| [Versions](src/main/java/com/agolden/shared/Versions.java) | `cmp()`, the Java twin of `compareVersions` in [@agoldenhub/types](../types/src/versions.ts): change both together                                                                                                                                                              |
| [Notify](src/main/java/com/agolden/shared/Notify.java)     | `channel()`: create a notification channel once, with its settings                                                                                                                                                                                                              |

Where the apps behaved differently, the difference is a parameter, so each app keeps its released behaviour: which pages may call `HUBA` (`Page.Callers`: aGoldenHub `OWN_ASSETS_ELSE_DROP`, aGoldenNoise `ASSETS_ELSE_IGNORE`, aGoldenTimer `ASSETS_ELSE_REFUSE`), which links stay inside (`Page.FILES`, `Page.OWN_ASSETS` or `Page.OWN_ASSETS_PARSED`), the Danger zone's look, the executor each app passes in (its call order).

## What belongs here

Java that two or more aGolden Android apps need, with no app's names, package, `R` or `BuildConfig` in it (pass the token, the package name or the text in). It must compile at the lowest `minSdk` of the apps (24, aGoldenTimer): guard newer APIs with `Build.VERSION.SDK_INT`. Plain Java and the Android SDK only: no AndroidX, no libraries.

Check a change by building every app: `npm run apk -w @agoldenhub/<app>-android` for `app-store`, `golden-timer` and `golden-noise` ([docs/android-testing.md](../../docs/android-testing.md)).
