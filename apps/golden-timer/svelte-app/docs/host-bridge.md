# Host bridge

aGoldenTimer's page runs inside a host: the Electron app ([apps/golden-timer/desktop](../../desktop/README.md), started by the [Windows](../../windows/README.md) and [Linux](../../linux-appimage/README.md) shells) or the Android WebView ([apps/golden-timer/android](../../android/README.md)). This file lists every name crossing that boundary, in both directions; the types are in [src/app.d.ts](../src/app.d.ts). In a plain browser there is no host: the page still works, minus what only a host can do, and a call rejects with "Open this inside the aGoldenTimer app."

The transport is the hub's ([hub host-bridge.md](../../../app-store/svelte-app/docs/host-bridge.md#calling-the-host-callname-args)): `hostBridge` from `@agoldenhub/page` behind one `call(name, args): Promise<unknown>` ([src/lib/bridge.ts](../src/lib/bridge.ts)); answers are `unknown` until narrowed.

## Host → page objects

| Name               | Host    | Set up in                                                                         | Shape                                                                                                                 |
| ------------------ | ------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `window.HUBW`      | desktop | the desktop preload (`contextBridge`)                                             | `call(name, args) → Promise<answer>`, over IPC channel `timer`                                                        |
| `window.trayOpt`   | desktop | the desktop preload                                                               | window/tray options and the danger zone: the same values as the hub's (`{ min, close, ask }`, `{ __x: 'danger', v }`) |
| `window.HUBA`      | Android | `MainActivity.java` (`addJavascriptInterface`)                                    | `call(name, argsJson, id)`: the answer comes later through `window.hubDone(id, ok, json)`                             |
| `window.AGDanger`  | Android | shared `Danger` ([android-shared](../../../../packages/android-shared/README.md)) | `info()` / `run(action)`, as the hub's                                                                                |
| `window.agAndroid` | Android | `MainActivity.java`                                                               | `theme("name\|css colour")`: the phone's bars take the page's background                                              |

## Calls: `call(name, args)`

A host answers only what it has: the page first asks `info` and shows a feature only when its `can` lists it; `timerState`, `flash` and `takeDismiss` go only to `platform: 'android'`. A call a host lacks rejects (`Not found`).

| Call            | Args                                                                               | Answer                                 | Desktop | Android | What the host does                                                                                                                                                                                     |
| --------------- | ---------------------------------------------------------------------------------- | -------------------------------------- | :-----: | :-----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `info`          | `{}`                                                                               | `{ platform, version, can: string[] }` |    ✓    |    ✓    | `platform`: `'win32' \| 'linux' \| 'android'`; `version`: the app's; `can`: the optional features below it offers                                                                                      |
| `alarms`        | `{ list: { at: number, label: string, secret?: boolean, alarm?: boolean }[] }`     | `{}`                                   |         |    ✓    | `can: 'nativeAlarms'`. Every time something will ring (epoch ms), soonest or not: it rings them while the app is closed or the phone locked (`alarm`: an alarm at a set time; `secret`: no time shown) |
| `timerState`    | `{ state: 'idle' \| 'running' \| 'paused' \| 'ringing', end, remain, hidden, id }` | `{}`                                   |         |    ✓    | the timer the bubble, the widget and the notification show: the soonest running one (`end`, epoch ms), else a paused one (`remain`, ms), else ringing; `id` is `'random'` or a timer's id              |
| `alarmSound`    | `{ data: string }`: the sound that rings next as a `data:` URL, `''` for the beeps | `{}`                                   |         |    ✓    | `can: 'nativeAlarms'`: what the system alarm plays                                                                                                                                                     |
| `flash`         | `{ on: boolean }`                                                                  | `{}`                                   |         |    ✓    | Settings → Flash: the full-screen alarm when the app is closed                                                                                                                                         |
| `keepAwake`     | `{ on?: boolean }`                                                                 | `{ on }`                               |         |    ✓    | `can: 'keepAwake'`: the host keeps the screen on while a timer runs (the page's own wake lock stands down)                                                                                             |
| `watchdog`      | `{ on?: boolean }`                                                                 | `{ on }`                               |         |    ✓    | `can: 'watchdog'`: reopen the app if it is closed while a timer runs                                                                                                                                   |
| `bubble`        | `{ on?: boolean }`                                                                 | `{ on }` (false when not allowed)      |         |    ✓    | `can: 'bubble'`: the floating bubble (asks for the overlay permission first)                                                                                                                           |
| `vibrateOnly`   | `{ on?: boolean }`                                                                 | `{ on }`                               |         |    ✓    | `can: 'vibrateOnly'`: the alarm notification vibrates without sound                                                                                                                                    |
| `notifications` | `{ open?: true }`                                                                  | `{ allowed: boolean }`                 |         |    ✓    | `can: 'notifications'`: whether alarms can ring while closed; `open` shows the system setting                                                                                                          |
| `takeDismiss`   | `{}`                                                                               | `{ at: number }` (0: none)             |         |    ✓    | an alarm dismissed from its notification while the app was closed, once: the page then ends what was due up to `at`                                                                                    |
| `raise`         | `{ on: boolean }`                                                                  | `{}`                                   |    ✓    |         | `can: 'raise'`: while something rings (Settings → Pop up on top, or Flash): the window shows, maximized and on top; `false` puts it back as it was                                                     |

`(on?)` calls: without `on` they only read the current value.

## Page → host functions (set by the page, called by the host)

[src/lib/host.ts](../src/lib/host.ts) `installHostApi()` puts these on `window` before the first render. The three `ff*` names are the earlier app's, so the Android code calls them unchanged.

| Function                                | Called by                                              | Does                                                                                             |
| --------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| `hubDone(id, ok, json)`                 | Android, answering `HUBA.call`                         | settles the waiting call                                                                         |
| `agTextSize.{bigger,smaller,reset,key}` | desktop: Ctrl + / − / 0, forwarded by the main process | page zoom                                                                                        |
| `ffStopFromBubble(id)`                  | Android: a tap on the floating bubble                  | the timer `id` (`'random'` or a timer's id) stops; one whose time is up is dismissed             |
| `ffDismissDone(upTo)`                   | Android: Dismiss on the alarm notification             | ends every timer due up to `upTo` (epoch ms) and everything ringing; returns how many it removed |
| `ffNotifCheck()`                        | Android: back from the notification settings           | asks `notifications` again and shows or hides the "notifications are off" warning                |

## Adding a call

1. Desktop: add a handler to the call table in [apps/golden-timer/desktop/src](../../desktop/src/); read arguments with `argStr` / `argBool`, answer only the trusted page.
2. Android: add a `case` to `handle()` in `MainActivity.java`, and list it in `info`'s `can` when it is optional.
3. Page: call it from the feature's `bridge.ts` and narrow the answer.
4. Add a row above.
