# Host bridge

The aGoldenNoise page runs inside a host: the Electron app ([windows](../../windows/README.md), [linux-appimage](../../linux-appimage/README.md)) or the Android WebView ([android](../../android/README.md)). This file lists every name crossing that boundary, in both directions; the types are in [src/app.d.ts](../src/app.d.ts). The hosts use the same names as aGoldenHub's ([its host bridge](../../../app-store/svelte-app/docs/host-bridge.md)), so the shared transport and the shared Settings cards work unchanged.

In a plain browser (`npm run dev`) there is no host: every call fails with "Open this inside the aGoldenNoise app.", the page still shows, Listen still plays, and Create the file is offered only with a host.

## Host → page objects (injected by the host)

| Name               | Host    | Shape                                                                                        |
| ------------------ | ------- | -------------------------------------------------------------------------------------------- |
| `window.HUBW`      | desktop | `call(name, args) → Promise<answer>` (preload, `contextBridge`)                              |
| `window.trayOpt`   | desktop | the window / tray options and the Danger zone, as in the hub                                 |
| `window.HUBA`      | Android | `call(name, argsJson, id)`: returns nothing; the answer comes later through `window.hubDone` |
| `window.AGDanger`  | Android | `info()` / `run(action)`, as in the hub                                                      |
| `window.agAndroid` | Android | `theme("name\|css colour")`: the phone's bars take the page's background                     |

## Calls: `call(name, args)`

[src/lib/bridge.ts](../src/lib/bridge.ts) is this page's instance of `hostBridge` from [@agoldenhub/page](../../../../packages/page/README.md). An answer `{ error: code }` (desktop) or a failed Android answer becomes a rejection whose message is the code; the page turns the codes below into sentences. Answers are `unknown` until narrowed.

| Call            | Args                                                                                 | Answer                                                              | Desktop | Android |
| --------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------- | :-----: | :-----: |
| `info`          | `{}`                                                                                 | `{ version, platform: 'windows' \| 'linux' \| 'android', canShow }` |    ✓    |    ✓    |
| `saveBegin`     | `{ name, mime }`: the suggested file name                                            | `{ path }` (where it will be), or `{ cancelled: true }`             |    ✓    |    ✓    |
| `saveAppend`    | `{ bytes: Uint8Array }` (desktop) / `{ b64 }` (Android): the next piece of the block | `{}`                                                                |    ✓    |    ✓    |
| `saveFlush`     | `{ times }`: write the pieces since the last flush that many times, then forget them | `{}`; progress through `saveProgress`                               |    ✓    |    ✓    |
| `saveEnd`       | `{}`                                                                                 | `{ path }`                                                          |    ✓    |    ✓    |
| `saveCancel`    | `{}`                                                                                 | `{}` (the half-written file is deleted)                             |    ✓    |    ✓    |
| `saveShow`      | `{}`                                                                                 | `{}`: shows the last file in its folder                             |    ✓    |    —    |
| `httpPost`      | `{ url, headers, body }`: only `https://api.anthropic.com/`                          | `{ status, body }`                                                  |    ✓    |    ✓    |
| `vaultGet`      | `{ key }`                                                                            | `{ value }` (`''` when none)                                        |    ✓    |    ✓    |
| `vaultSet`      | `{ key, value }`: `''` removes it                                                    | `{ safe }`: false when it is kept only while the app runs           |    ✓    |    ✓    |
| `updateCheck`   | `{}`                                                                                 | `{ available, latest?, current }`                                   |    ✓    |    ✓    |
| `updateInstall` | `{}`                                                                                 | `{}`; progress through `updateProgress`                             |    ✓    |    ✓    |

On the desktop every call is answered by [@agoldenhub/golden-noise-desktop](../../desktop/README.md); which file handles each one, and the checks it makes: [its architecture → Calls](../../desktop/docs/architecture.md#calls). `trayOpt` is the kit's ([desktop-kit shell/tray.ts](../../../../packages/desktop-kit/src/shell/tray.ts)).

Error codes the page explains: `full`, `toobig` (FAT32's 4 GB), `write`, `open`, `picker`, `network`, `bad-answer` (GitHub's answer isn't a release), `checksum` (the download isn't the file GitHub lists), `permission`, `not-portable`, `no-asset`, `no-token`.

Why the bytes go through the host: a page can't write a file of several GB where the user chooses, and the file is a short block written many times (`saveFlush` with `times`), so the page hands over a few minutes of sound once and the host repeats it. Why `httpPost`: the page opens from disk and can't always reach the Claude API itself; the host sends the request, and only to `api.anthropic.com`.

## Page → host functions (set by the page, called by the host)

[src/lib/host.ts](../src/lib/host.ts) puts these on `window` before the first render; nothing else in the page adds `window.*` names.

| Function                                | Called by                    | Does                                                          |
| --------------------------------------- | ---------------------------- | ------------------------------------------------------------- |
| `hubDone(id, ok, json)`                 | Android, answering a call    | settles the waiting call                                      |
| `saveProgress(pct)`                     | both, during `saveFlush`     | the "Writing the file… N %" bar                               |
| `updateProgress(pct)`                   | both, during `updateInstall` | "Downloading… N %"                                            |
| `agTextSize.{bigger,smaller,reset,key}` | desktop (Ctrl + / − / 0)     | page zoom                                                     |
| `agBack()`                              | Android Back key             | closes Settings or an open dialog; `false` lets Android leave |

## Adding a call

1. Desktop: a handler in the noise main process's call table ([apps/golden-noise/desktop/src/actions/calls.ts](../../desktop/src/actions/calls.ts)); arguments read only with the shared argument guards.
2. Android: a `case` in `MainActivity.java`'s call handler, or hide the feature on Android.
3. Page: call it from the feature's `bridge.ts` / `actions.ts` and narrow the answer.
4. A row in the table above.
