# @agoldenhub/golden-timer-android (apps/golden-timer/android)

aGoldenTimer for Android: one Activity with a WebView that shows the [svelte-app](../svelte-app/README.md) page, plus the Java side of what only a phone does: alarms that ring while the app is closed or the phone locked, the full-screen flash, the floating bubble, the home-screen widget, the keep-alive watchdog, the danger zone. Plain Java, no AndroidX, no Gradle wrapper. Min SDK 24 (Android 7), target SDK 34. Updates come from [aGoldenHub](../../app-store/android/README.md); this app has no updater.

It replaces the earlier aGoldenTimer app in place, so its identity is the released app's and must not change: application id `com.agolden.flipfuse.public`, Java package and Gradle `namespace` `com.agolden.flipfuse` (launchers keep home-screen widgets and Android keeps alarms by class name), the `ff` SharedPreferences and their keys, the notification channels, and the page address `file:///android_asset/index.html` (which holds the page's `localStorage`). What each of these is: [docs/architecture.md](docs/architecture.md).

The npm workspace depends on the svelte-app so turbo builds it first; [app/build.gradle](app/build.gradle) reads `../../svelte-app/build` as the APK's assets.

## Build

Needs JDK 17, Gradle 8 on `PATH` and an Android SDK, as for [aGoldenHub's Android app](../../app-store/android/README.md#build).

| Command                                                       | What                                                 |
| ------------------------------------------------------------- | ---------------------------------------------------- |
| `npx turbo run apk --filter=@agoldenhub/golden-timer-android` | release APK in `app/build/outputs/apk/release/`      |
| `gradle -p apps/golden-timer/android :app:assembleDebug`      | debug APK (the SDK's debug key; build the page first) |

| Environment variable             | Used for                                                                    |
| -------------------------------- | --------------------------------------------------------------------------- |
| `KS_PATH`, `KS_PASS`, `KS_ALIAS` | release signing key (default path `app/release.jks`, alias `agoldenpublic`) |
| `GITHUB_RUN_NUMBER`              | `versionCode` and `versionName` `1.<n>` (defaults `1` / `1.1`)              |

A release must be signed with the earlier app's key and have a higher `versionCode` than its last release, or Android refuses it as an update.

## Source

In [app/src/main/java/com/agolden/flipfuse/](app/src/main/java/com/agolden/flipfuse/), and in the [android-kit](../../../packages/android-kit/README.md) library (`com.agolden.kit`, included as `:kit` by [settings.gradle](settings.gradle)): `Page` (the queue into the page, `hubDone` answers, Back, bar colours) and `Danger`.

| File                                                                             | What                                                                                                             |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| [MainActivity.java](app/src/main/java/com/agolden/flipfuse/MainActivity.java)   | the WebView, the `HUBA` call handler, sound file picker, showing over the lock screen; Back key and bar colours through the kit's `Page` |
| [AlarmReceiver.java](app/src/main/java/com/agolden/flipfuse/AlarmReceiver.java) | system alarms for every timer and alarm, the "Time!" notification with Dismiss, notification channels, the flash |
| [BootReceiver.java](app/src/main/java/com/agolden/flipfuse/BootReceiver.java)   | after a restart or an update: sets the alarms again, restarts the watchdog                                       |
| [BubbleService.java](app/src/main/java/com/agolden/flipfuse/BubbleService.java) | the floating bubble showing the time left (tap: stop, hold: open, drag to ✕: close)                               |
| [KeepService.java](app/src/main/java/com/agolden/flipfuse/KeepService.java)     | the watchdog: reopens the app if it's closed while a timer runs                                                  |
| [TimerWidget.java](app/src/main/java/com/agolden/flipfuse/TimerWidget.java)     | the home-screen widget: the next timer counting down, how many more run                                          |
| [SoundProvider.java](app/src/main/java/com/agolden/flipfuse/SoundProvider.java) | hands the picked alarm sound to Android's notification system                                                    |
| [kit Danger.java](../../../packages/android-kit/src/main/java/com/agolden/kit/Danger.java)               | `AGDanger`: Settings → Danger zone (reset / uninstall)                                                           |
| [AndroidManifest.xml](app/src/main/AndroidManifest.xml)                          | permissions, receivers, services, the provider                                                                   |
| [res/](app/src/main/res/)                                                        | launcher icon, window theme, the widget's layout, background and description                                     |

## Docs

- [docs/architecture.md](docs/architecture.md): loading the page, the bridges and each call, alarms, bubble, widget, watchdog, stored preferences, notification channels, permissions
- The names between page and host: [svelte-app/docs/host-bridge.md](../svelte-app/docs/host-bridge.md)

Generated, git-ignored: `.gradle/`, `build/`, `app/build/`, `local.properties`.
