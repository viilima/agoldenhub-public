# Host bridge

The page runs inside a host: the Electron app ([packages/desktop](../../../../packages/desktop/README.md)) or the Android WebView ([apps/app-store/android](../../android/README.md)). This file lists every name crossing that boundary, in both directions. The types are in [src/app.d.ts](../src/app.d.ts). How each host implements and secures its side: [desktop architecture](../../../../packages/desktop/docs/architecture.md#ipc-and-security), [Android architecture](../../android/docs/architecture.md#bridges).

## Host → page objects (injected by the host)

| Name               | Host    | Set up in                                                                                                         | Shape                                                                                                                                                                                                                         |
| ------------------ | ------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `window.HUBW`      | desktop | [preload.cjs](../../../../packages/desktop-kit/preload.cjs) (`contextBridge`)                                     | `call(name, args) → Promise<answer>`, over IPC channel `hub`                                                                                                                                                                  |
| `window.trayOpt`   | desktop | [preload.cjs](../../../../packages/desktop-kit/preload.cjs)                                                       | `(value?) → Promise<answer>`, over IPC channel `tray-opt`: window/tray options and extensions                                                                                                                                 |
| `window.HUBA`      | Android | [MainActivity.java](../../android/app/src/main/java/com/agolden/hub/MainActivity.java) (`addJavascriptInterface`) | `call(name, argsJson, id)`: returns nothing; the answer comes later through `window.hubDone`. Only the app's own page (`file:///android_asset/`) is answered: a call from any other page is dropped (no `hubDone`) and logged |
| `window.AGDanger`  | Android | [Danger.java](../../../../packages/android-shared/src/main/java/com/agolden/shared/Danger.java)                   | `info()` / `run(action)`: synchronous, return JSON strings                                                                                                                                                                    |
| `window.agAndroid` | Android | [MainActivity.java](../../android/app/src/main/java/com/agolden/hub/MainActivity.java)                            | `theme("name\|css colour")`: the phone's bars take the page's background                                                                                                                                                      |

A plain browser has none of them; the page then shows "Open this inside the aGoldenHub app."

## Calling the host: `call(name, args)`

[bridge.ts](../src/lib/bridge.ts) is the hub's instance of the shared transport, `hostBridge` from [@agoldenhub/page](../../../../packages/page/README.md), with `HUBW` / `HUBA` as its hosts. It hides the two transports behind one `call(name, args): Promise<unknown>` (and `callRecord`, which turns a non-object answer into `{}`):

- Desktop: `HUBW.call` resolves with the handler's return value; an answer `{ error }` is turned into a rejection.
- Android: each call gets an id; `HUBA.call(name, JSON.stringify(args), id)`; the host later runs `window.hubDone(id, ok, json)`, which resolves or rejects the waiting promise.

Answers are `unknown`: check them with the guards from [@agoldenhub/types](../../../../packages/types/README.md) before use.

| Call         | Args                                                                                                     | Answer                                                                                             | Desktop |            Android            |
| ------------ | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | :-----: | :---------------------------: |
| `status`     | `{ fresh }`: `true` waits for GitHub ("Check for updates")                                               | `HubInfo` ([contract.md](contract.md))                                                             |    ✓    |               ✓               |
| `install`    | `{ key, all }`: `all` while running "Update all"                                                         | `InstallResult`; progress via `hubProgress`                                                        |    ✓    |               ✓               |
| `uninstall`  | `{ key }`                                                                                                | `{ note }`, `{ cancelled: true }`, or Android without root `{ asked: true }` (its own screen asks) |    ✓    |               ✓               |
| `open`       | `{ key }`                                                                                                | `{ note?, cancelled? }`                                                                            |    ✓    |               ✓               |
| `running`    | `{}`                                                                                                     | `{ keys: string[] }`                                                                               |    ✓    |           ✓ (root)            |
| `stop`       | `{ key }`: close the normal way                                                                          | `{ note?, cancelled? }`                                                                            |    ✓    |               ✓               |
| `forceClose` | `{ key }`                                                                                                | `{ note?, cancelled? }`                                                                            |    ✓    |               ✓               |
| `changes`    | `{ repo, from, to }`: versions                                                                           | `{ commits: string[] }` (messages between the `v<from>` and `v<to>` tags, at most 80)              |    ✓    |               ✓               |
| `link`       | `{ url }`: opened in the system browser (http/https only on desktop)                                     | `{}`                                                                                               |    ✓    |               ✓               |
| `settings`   | one of: `{ <BooleanSetting>: boolean }`, `{ installDir: 'pick' \| 'default' }`, `{ admin: { key, on } }` | `{}` (or `{ admin }`)                                                                              |    ✓    | `notify`, `auto`, `root` only |
| `folder`     | `{ key, kind: 'install' \| 'files' }`                                                                    | `{ note? }`                                                                                        |    ✓    |               —               |
| `locate`     | `{ key }`: file picker for an app installed somewhere unusual                                            | `{}`                                                                                               |    ✓    |               —               |
| `updateLog`  | `{}` read, `{ note }` append, `{ clear: true }` clear                                                    | log text / `true` / `''`                                                                           |    ✓    |               —               |
| `log`        | `{ text }`: an error the page couldn't show ([errors-and-csp.md](errors-and-csp.md))                     | `{}`; desktop: a `page error:` line in the update log, Android: logcat                             |    ✓    |               ✓               |
| `claudeKey`  | `{ key }` keeps it encrypted (`''` deletes it), `{}` only asks                                           | `{ has }`, never the key; refuses where the system has no keyring                                  |    ✓    |  — (the page keeps the key)   |
| `claude`     | `{ request }`: one Messages API request, sent with the kept key                                          | `{ status, answer }` (HTTP status and its JSON)                                                    |    ✓    |     — (the page sends it)     |

A call a host doesn't have rejects (desktop: `{ error: 'Not found' }`; Android: `Not found`). The page hides the desktop-only features on Android by checking `hub.status.platform`.

## `trayOpt` (desktop only)

| Value                                                            | Does                                                                         | Answer                                                       |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------ |
| none                                                             | read the window options                                                      | `{ min, close, ask }`                                        |
| `{ min?, close?, ask? }` (booleans)                              | set "Minimize to tray", "Close to tray", "Ask before quitting" and save them | `{ min, close, ask }`                                        |
| `{ __x: 'appdir', v: 'get' \| 'open' }`                          | the folder this copy runs from (`'open'` also opens it)                      | `{ dir }`                                                    |
| `{ __x: 'danger', v: 'info' }`                                   | what the Danger zone can do                                                  | `{ ok, can: { reset, uninstall, uninstallAll }, exe, data }` |
| `{ __x: 'danger', v: 'reset' \| 'uninstall' \| 'uninstallAll' }` | asks in a native dialog, then does it and quits                              | `{ ok, cancelled?, note? }`                                  |

Used by [TrayRows](../../../../packages/svelte-components/src/TrayRows.svelte) (@agoldenhub/svelte-components, in [GeneralSettings.svelte](../src/lib/components/GeneralSettings.svelte)) and `findDangerBridge` ([@agoldenhub/page danger.ts](../../../../packages/page/src/danger.ts), called by [SettingsTab.svelte](../src/lib/components/SettingsTab.svelte) for the Danger zone card). On Android, `findDangerBridge` uses `AGDanger` instead (`info()` answers `{ android: true, can: { reset, uninstall, uninstallAll: false } }`). Both hosts ask once more in a native dialog: the page's 3 presses alone can't reset or uninstall.

## Page → host functions (set by the page, called by the host)

[src/lib/host.ts](../src/lib/host.ts) `installHostApi()` puts these on `window` before the first render. Nothing else in the page should add `window.*` names.

| Function                                | Called by                                                                                       | Does                                                                                  |
| --------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `hubDone(id, ok, json)`                 | Android, answering `HUBA.call`                                                                  | settles the waiting call                                                              |
| `hubProgress(key, pct, text)`           | desktop (download progress) and Android (download / install)                                    | fills `hub.progress[key]` and the check screen's bar                                  |
| `hubRefresh()`                          | desktop (window focus, at most once a minute; after background checks) and Android (`onResume`) | `loadStatus()`: asks for `status` again                                               |
| `updateAll()`, `install(key, all?)`     | desktop tray menu ("Update all", per-app update), after showing the window                      | same as the buttons                                                                   |
| `agTextSize.{bigger,smaller,reset,key}` | desktop: Ctrl + / − / 0 are intercepted in the main process and forwarded here                  | page zoom ([state.md](state.md))                                                      |
| `agBack()`                              | Android Back key                                                                                | closes the newest open overlay, else goes to the Apps tab; `false` lets Android leave |

Features that want the Back key register with `onBack(handler)` from `host.ts`.

## Adding a call

1. Desktop: add a handler to the `calls` table in [actions/calls.ts](../../../../packages/desktop/src/actions/calls.ts); read arguments only with `argStr` / `argBool` ([architecture](../../../../packages/desktop/docs/architecture.md#ipc-and-security)).
2. Android: add a `case` to `handle()` in [MainActivity.java](../../android/app/src/main/java/com/agolden/hub/MainActivity.java), or hide the feature on Android.
3. Page: call it through `call` / `callRecord` from the feature's actions module and narrow the answer.
4. Add a row to the table above.
