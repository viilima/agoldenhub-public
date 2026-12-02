# Android architecture

How aGoldenTimer's Android app is built. It follows [aGoldenHub's Android app](../../../app-store/android/docs/architecture.md) where the two do the same thing (loading the page, `HUBA`, `AGDanger`, `agAndroid`, Back). Classes are in [app/src/main/java/com/agolden/flipfuse/](../app/src/main/java/com/agolden/flipfuse/); `Page` and `Danger` are the shared [android-kit](../../../../packages/android-kit/README.md)'s.

## Keeping existing installs

The app updates the earlier aGoldenTimer in place. These are that app's and stay as they are:

| What                                                    | Why                                                                                            |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| application id `com.agolden.flipfuse.public`            | Android's identity for the app; a new id is a second app                                       |
| Java package and `namespace` `com.agolden.flipfuse`     | launchers keep home-screen widgets (`.TimerWidget`) and Android keeps alarms by class name      |
| page address `file:///android_asset/index.html`         | the WebView keeps `localStorage` per origin: another address starts the page with no data      |
| `ff` SharedPreferences and their keys (below)           | settings, running timers and the bubble's spot carry over                                      |
| notification channel ids (below)                        | the user's per-channel choices (sound, vibration, importance) carry over                       |
| provider authority `com.agolden.flipfuse.public.sound`  | the custom-sound channels point at it                                                          |

## Loading the page

- [app/build.gradle](../app/build.gradle) reads `../../svelte-app/build` as the APK's assets (`index.html`; AGP's default ignore list skips `_app/`).
- [MainActivity](../app/src/main/java/com/agolden/flipfuse/MainActivity.java) creates a WebView with JavaScript and DOM storage on, media playback without a tap (the page rings by itself), and loads `file:///android_asset/index.html`. Any link that isn't `file:` opens in the system browser.
- Calls into the page before `onPageFinished` are queued and run once it has loaded (except `hubDone`): the kit's `Page`.
- The page's `<input type="file" accept="audio/*">` opens Android's file picker (`onShowFileChooser`), for the coin's and the alarms' sounds.

## Bridges

The names, arguments and answers are in [host-bridge.md](../../svelte-app/docs/host-bridge.md); this is how Android implements them.

| Interface   | Class                                                                 | Notes                                                                                                                                                                                                                                                                              |
| ----------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HUBA`      | `MainActivity.Bridge`                                                 | `call(name, argsJson, id)` runs `handle(name, args)` on one background thread (so calls run in the order the page sent them: `timerState` and `alarms` must not overtake each other), then calls `window.hubDone(id, ok, json)` on the UI thread. An exception becomes `ok = false` with `{ error }`; unknown names throw `Not found`. Only the app's own page (`file:///android_asset/`) may call. |
| `AGDanger`  | [kit Danger.java](../../../../packages/android-kit/src/main/java/com/agolden/kit/Danger.java) | `info()` / `run(action)` answer synchronously in JSON. Only the app's own page may use it, and `run` asks again in a dialog the app draws itself; uninstalling offers to delete the files saved under `Documents/aGoldenApps/aGoldenTimer`. `uninstallAll` isn't offered.          |
| `agAndroid` | the kit's `Page.theme()`                                              | `theme("name\|colour")`: status and navigation bars take the page's background, with dark icons in Light                                                                                                                                                                         |

The earlier app's synchronous `AGoldenApp` object and its `agVault` (Android Keystore secrets) are gone: nothing on the page uses them. A phone updated from the earlier app still holds the `agvault` SharedPreferences and Keystore key `agvault`; nothing reads them.

### The calls

| Call            | What `handle` does                                                                                                                                                                                                                                 |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `info`          | `{ platform: 'android', version: versionName, can: ['nativeAlarms', 'keepAwake', 'watchdog', 'bubble', 'vibrateOnly', 'notifications'] }`                                                                                                        |
| `alarms`        | `AlarmReceiver.scheduleMany` (one system alarm each, the 30 soonest), `TimerWidget.save` (stores `widgetTimers`: the timers, `scheduled`: everything, also in device-protected storage), `KeepService.sync`, keep-awake; asks for the notification permission when the list isn't empty |
| `timerState`    | keeps `state`, `end`, `remain`, `hidden`, `id` in static fields the bubble reads every 250 ms; leaving `ringing` takes the app off the lock screen                                                                                                |
| `alarmSound`    | decodes the `data:` URL into `files/alarm_sound`, its tag (a hash of the bytes) in `alarmSoundTag`; `''` deletes both, so the system alarm sound plays                                                                                         |
| `flash`         | `flash` preference                                                                                                                                                                                                                                 |
| `keepAwake`     | `keepAwake` preference; the window keeps `FLAG_KEEP_SCREEN_ON` while it's on and a timer runs                                                                                                                                                      |
| `watchdog`      | `watchdog` preference, then `KeepService.sync`                                                                                                                                                                                                     |
| `bubble`        | `bubble` preference; turning it on without "display over other apps" shows a dialog that opens that setting. Answers `on` only when both are true                                                                                                  |
| `vibrateOnly`   | `vibrateOnly` preference, also in device-protected storage                                                                                                                                                                                         |
| `notifications` | `allowed`: the permission (Android 13+) and the app's notifications switch. `open` shows Android's notification settings; back from there, `ffNotifCheck()`                                                                                       |
| `takeDismiss`   | `dismissAt` (the later of the normal and the device-protected copy), then removes it: `{ at }`, 0 when none                                                                                                                                       |

### Java calling the page

With `evaluateJavascript`, queued until the page has loaded:

- `ffStopFromBubble(id)`: a tap on the bubble. When the page isn't running, the bubble opens the app instead.
- `ffDismissDone(upTo)`: Dismiss on the alarm notification, `upTo` the moment it was pressed. When the page isn't running, `AlarmReceiver` stores that moment as `dismissAt` (the page collects it with `takeDismiss`) and closes the bubble.
- `ffNotifCheck()`: after the notification permission prompt, and back from the notification settings.
- `agBack()` on the Back key; when it answers `false`, the app goes to the background (it isn't closed, so running timers carry on).

## Ringing while closed

- **Alarms.** `AlarmReceiver.scheduleMany` sets one `AlarmManager` alarm per item (`setAlarmClock` when exact alarms are allowed, else `setAndAllowWhileIdle`), request codes `100 + n`, and cancels the earlier set (`alarmN`) and the single alarm older versions used. `BootReceiver` sets them again from `scheduled` after `BOOT_COMPLETED`, `LOCKED_BOOT_COMPLETED` (before the first unlock, from device-protected storage) and `MY_PACKAGE_REPLACED` (aGoldenHub installed an update), and restarts the watchdog when a timer still runs.
- **The notification.** When an alarm fires and the app isn't on screen, `AlarmReceiver.showAlarm` posts "Time!" (id 1001) with Dismiss, as a full-screen intent, insistent (rings until dismissed) unless vibrate-only. On screen, the page rings itself and `onResume` clears the notification.
- **The flash.** With Settings → Flash on and "display over other apps" allowed, the alarm also opens `MainActivity` with `ring = true`: it shows over the lock screen and turns the screen on until the page leaves `ringing`.
- **The sound.** Android fixes a channel's sound when it is created, so each picked sound gets its own channel `timer_alarm_c<tag>`, played from `content://com.agolden.flipfuse.public.sound/<tag>` ([SoundProvider](../app/src/main/java/com/agolden/flipfuse/SoundProvider.java)); older ones are deleted. Before the first unlock the file can't be read, so the default channel rings.
- **The widget.** [TimerWidget](../app/src/main/java/com/agolden/flipfuse/TimerWidget.java) shows the soonest of `widgetTimers` as a `Chronometer` counting down (no time for a secret timer) and "+n more running"; it redraws on every `alarms` call and when an alarm fires.
- **The bubble.** [BubbleService](../app/src/main/java/com/agolden/flipfuse/BubbleService.java) starts when the app leaves the screen with a timer running, paused or ringing, `bubble` on and the overlay allowed, and stops when it comes back or the timer goes idle. Tap: stop that timer; hold: open the app; drag to the ✕: close it. Its spot is saved as `bubbleX` / `bubbleY`.
- **The watchdog.** [KeepService](../app/src/main/java/com/agolden/flipfuse/KeepService.java), with `watchdog` on and a timer (not an alarm) running, is a foreground service with a countdown notification (none for a secret timer). When the app's task is removed, or the service is restarted by Android, it opens the app again: directly with "display over other apps", else with root (`su -c am start`), else it posts "A timer is still running".

## Stored state

The page's own data lives in the WebView's `localStorage` (`ff.*` keys). The Java side keeps the `ff` SharedPreferences:

| Key                            | Written by                     | What                                                                                   |
| ------------------------------ | ------------------------------ | -------------------------------------------------------------------------------------- |
| `widgetTimers`                 | `alarms`                       | JSON list of the running timers (no alarms at a set time): widget, watchdog, keep-awake |
| `scheduled`                    | `alarms`                       | JSON list of everything that will ring: set again after a restart                       |
| `alarmN`                       | `AlarmReceiver.scheduleMany`   | how many system alarms are set (device-protected copy only)                             |
| `alarmSoundTag`                | `alarmSound`                   | the picked sound's tag (the file is `files/alarm_sound`)                                |
| `flash`, `keepAwake`, `watchdog`, `bubble`, `vibrateOnly` | their calls | the Settings switches                                                     |
| `bubbleX`, `bubbleY`           | `BubbleService`                | where the bubble was left                                                               |
| `dismissAt`                    | `AlarmReceiver` (Dismiss)      | when Dismiss was pressed with the page closed; cleared by `takeDismiss`                 |

`widgetTimers`, `scheduled`, `alarmN`, `vibrateOnly` and `dismissAt` are also kept in device-protected storage (`AlarmReceiver.bootPrefs`), the only storage readable after a restart before the first unlock (the receivers are `directBootAware`). Keys only the earlier app's updater wrote (`autoUpdate`, `autoInstall`, `reopenAfterUpdate`) may still be there; nothing reads them.

## Notification channels

| Id                    | Name                             | Used for                                                    |
| --------------------- | -------------------------------- | ----------------------------------------------------------- |
| `timer_alarm`         | Timer alarm                      | "Time!" with the system alarm sound                          |
| `timer_alarm_c<tag>`  | Timer alarm (your sound)         | "Time!" with the picked sound                               |
| `timer_alarm_vibrate` | Timer alarm (vibrate only)       | "Time!" with a 30 s buzz and no sound                        |
| `bubble`              | Floating bubble                  | the bubble's foreground-service notification (id 2002)      |
| `keep`                | Timer running                    | the watchdog's foreground-service notification (id 41)      |
| `keepask`             | Timer closed                     | "A timer is still running" when the watchdog can't reopen (id 42) |

## Permissions

| Permission                                         | For                                                                        |
| -------------------------------------------------- | -------------------------------------------------------------------------- |
| `POST_NOTIFICATIONS`                               | the alarm notification (asked at start and when something is scheduled)  |
| `USE_EXACT_ALARM`, `SCHEDULE_EXACT_ALARM` (≤ 32)   | alarms at the exact second                                                 |
| `USE_FULL_SCREEN_INTENT`                           | the alarm notification over the lock screen                               |
| `SYSTEM_ALERT_WINDOW`                              | the bubble, the flash and the watchdog opening the app from the background |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_SPECIAL_USE` | the bubble and the watchdog (`specialUse` services)                    |
| `RECEIVE_BOOT_COMPLETED`                           | setting the alarms again after a restart                                   |
| `VIBRATE`                                          | the alarm's vibration                                                      |
| `REQUEST_DELETE_PACKAGES`                          | Settings → Danger zone → Uninstall                                         |

The earlier app's `INTERNET` and `REQUEST_INSTALL_PACKAGES` were only for its own updater and are gone: the app makes no network requests.
