# Host bridge

The aGoldenSpecs page runs inside a host: the Electron app ([windows](../../windows/README.md), [linux-appimage](../../linux-appimage/README.md), both running [@agoldenhub/golden-specs-desktop](../../desktop/README.md)) or the Android WebView ([android](../../android/README.md)). This file lists every name crossing that boundary, in both directions; the types are in [src/app.d.ts](../src/app.d.ts) and [src/lib/contract/](../src/lib/contract/index.ts). The hosts use the same names as aGoldenHub's ([its host bridge](../../../app-store/svelte-app/docs/host-bridge.md)), so the shared transport and the shared Settings cards work unchanged.

In a plain browser (`npm run dev`) there is no host: the page shows a small preview report made from what the browser itself can tell (threads, graphics renderer, screen), saving downloads the files, and everything else that needs the machine is hidden.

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

| Call            | Args                                                        | Answer                                                                                                                                                  | Desktop | Android |
| --------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | :-----: | :-----: |
| `info`          | `{}`                                                        | `{ version, platform: 'windows' \| 'linux' \| 'android', canShow, canShare }`                                                                           |    ✓    |    ✓    |
| `scan`          | `{}`                                                        | a report, `WireReport` in [contract/report.ts](../src/lib/contract/report.ts) (can take up to a minute)                                                 |    ✓    |    ✓    |
| `saveFile`      | `{ name, mime, b64 }`: the file's suggested name and bytes  | `{ path, name }` (desktop) / `{ path, name, uri }` (Android): where it went; a taken name gets ` (2)`, never overwrites                                 |    ✓    |    ✓    |
| `openFile`      | `{ path }` (desktop) / `{ uri, mime }` (Android)            | `{}`: opens a saved file in the system's own app; only files in the save folder                                                                         |    ✓    |    ✓    |
| `showFile`      | `{ path }`                                                  | `{}`: shows a saved file in its folder                                                                                                                  |    ✓    |    —    |
| `shareFile`     | `{ uri, mime }`                                             | `{}`: Android's share sheet                                                                                                                             |    —    |    ✓    |
| `openFolder`    | `{}`                                                        | `{}`: opens the save folder                                                                                                                             |    ✓    |    —    |
| `saveDirGet`    | `{}`                                                        | `{ dir, custom }`: where reports are saved, and whether the user picked it                                                                              |    ✓    |    ✓    |
| `saveDirPick`   | `{}`                                                        | `{ dir, custom, moved }` (`moved`: how many files moved) or `{ cancelled: true }`: the host's folder picker, then its own "move what's saved?" question |    ✓    |    ✓    |
| `saveDirReset`  | `{}`                                                        | `{ dir, custom: false, moved }`: back to the default folder (same question)                                                                             |    ✓    |    ✓    |
| `httpPost`      | `{ url, headers, body }`: only `https://api.anthropic.com/` | `{ status, body }`                                                                                                                                      |    ✓    |    ✓    |
| `vaultGet`      | `{ key }`                                                   | `{ value }` (`''` when none)                                                                                                                            |    ✓    |    ✓    |
| `vaultSet`      | `{ key, value }`: `''` removes it                           | `{ safe }`: false when it is kept only while the app runs                                                                                               |    ✓    |    ✓    |
| `updateCheck`   | `{}`                                                        | `{ available, latest?, current }`                                                                                                                       |    ✓    |    ✓    |
| `updateInstall` | `{}`                                                        | `{}`; progress through `updateProgress`                                                                                                                 |    ✓    |    ✓    |

A failed `scan` rejects with the collector's own message, shown as is. Error codes the page explains: `write` (the file couldn't be written), `open` (the system couldn't open a saved file), `not-allowed` (a path outside the save folder), `picker`, `network`, `permission`, `not-portable`, `no-asset`, `no-token`, `http-<status>`.

The Claude key is kept under the released app's name `agc.key` (vault). Why `httpPost`: the page opens from disk and can't always reach the Claude API itself; the host sends the request, and only to `api.anthropic.com`.

### The default save folder

- Windows and Linux: `~/aGolden/aGoldenSpecs/Files` (`C:\Users\<you>\aGolden\aGoldenSpecs\Files`). A folder the user picked is kept in `savedir.json` (`{ "dir": "<path>" }`) in the app's `Settings` folder (Electron's `userData`), as the released app did; aGoldenHub reads it when it uninstalls the app.
- Android: `Documents/aGoldenApps/aGoldenSpecs`; a picked folder is a document tree the user chose (Storage Access Framework).

## Page → host functions (set by the page, called by the host)

[src/lib/host.ts](../src/lib/host.ts) puts these on `window` before the first render; nothing else in the page adds `window.*` names.

| Function                                | Called by                    | Does                                                          |
| --------------------------------------- | ---------------------------- | ------------------------------------------------------------- |
| `hubDone(id, ok, json)`                 | Android, answering a call    | settles the waiting call                                      |
| `updateProgress(pct)`                   | both, during `updateInstall` | "Downloading… N %"                                            |
| `agTextSize.{bigger,smaller,reset,key}` | desktop (Ctrl + / − / 0)     | page zoom                                                     |
| `agBack()`                              | Android Back key             | closes Settings or an open dialog; `false` lets Android leave |

## Adding a call

1. Desktop: a handler in the specs main process's call table ([apps/golden-specs/desktop/src/actions/calls.ts](../../desktop/src/actions/calls.ts)); arguments read only with the shared argument guards.
2. Android: a `case` in `MainActivity.java`'s call handler, or hide the feature on Android.
3. Page: call it from the feature's `bridge.ts` / `actions.ts` and narrow the answer.
4. A row in the table above.
