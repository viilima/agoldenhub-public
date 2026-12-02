# @agoldenhub/golden-timer-desktop (apps/golden-timer/desktop)

aGoldenTimer's Electron main process and preload, which its [Windows](../windows/README.md) and [Linux](../linux-appimage/README.md) apps run: their `main.ts` calls `clean()`, then `start()`. The generic parts (one copy at a time, the data folder, serving the page, the secure window, the tray options and the Danger zone) come from [@agoldenhub/desktop-kit](../../../packages/desktop-kit/README.md); this package holds what only aGoldenTimer does.

| File                               | What                                                                                                                                      |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| [src/start.ts](src/start.ts)       | start-up (below), the window                                                                                                              |
| [src/calls.ts](src/calls.ts)       | the page's calls (`window.HUBW`, IPC `timer`): `info`, `raise` ([host-bridge.md](../svelte-app/docs/host-bridge.md))                      |
| [icons/](icons/)                   | the app icon: `icon.png` (window, tray, AppImage), `icon.ico` (the `.exe`, build time only)                                               |
| [src/old-data.ts](src/old-data.ts) | bringing over what versions before 1.4 kept, and the page's address                                                                       |
| [preload.cjs](preload.cjs)         | Linux: fills the page's storage from the old version's file before the page starts. CommonJS (sandboxed preload), type-checked from JSDoc |

## Start-up

1. `setupHome({ thorough: true })`: data in `~/aGolden/aGoldenTimer/Settings` (the product name; where 1.3 kept it). Electron's default folder is moved there once, each file checked byte for byte; a move that fails half way is cleared and tried again next start.
2. `claim()`: one copy at a time. Then no spell-check download, Ctrl + / − / 0 to the page.
3. Windows: the storage of a version before 1.4 (`%APPDATA%` or `%LOCALAPPDATA%\aGoldenTimer.exe\EBWebView`, or `aGoldenTimer.exe.WebView2` beside the `.exe`) is copied into `userData` once, when this version has none, with the address its keys belong to in `page-host.txt`. The files go to a staging folder first and take their place only once all of them copied, so a locked file leaves nothing behind and the copy is tried again next start.
4. Once Electron is ready: the `timer` call channel; the page (the shell's `page/`, the [svelte-app](../svelte-app/README.md) build) is served at `http://localhost:47813/` (or `page-host.txt`'s address) and opened there, because the saved `localStorage` belongs to that address. The window keeps running at full speed while hidden (`backgroundThrottling: false`) and may play sound without a click first. The window is the kit's `secureWindow` with this package's own preload. Its place, size, the tray switches and the Danger zone come from the kit's `attach` ([@agoldenhub/desktop-kit](../../../packages/desktop-kit/README.md)), with `lastResortIcon`: the tray icon appears only when the window is about to be hidden; the X hides it to the tray or quits (asking first when Ask before quitting is on).
5. If any of this fails (or the page can't be opened), a message says why and the app ends: without a window it could neither be used nor shown again.

## Data on disk

| Where                                                                                           | What                                                                                                          |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `~/aGolden/aGoldenTimer/Settings` (`userData`)                                                  | the page's `localStorage` (every `ff.*` key: [svelte-app](../svelte-app/README.md)), Chromium's files         |
| `userData/moved-from.txt`                                                                       | written after Electron's default folder was moved here                                                        |
| `userData/moved-from-old-timer.txt`                                                             | written after a version before 1.4's data was brought over: never again after that                            |
| `userData/tray.json`, `userData/window.json`                                                    | the tray switches and the window's place ([@agoldenhub/desktop-kit](../../../packages/desktop-kit/README.md)) |
| `userData/page-host.txt`                                                                        | the address the page is opened at, when not `localhost:47813`                                                 |
| Linux, read only: `~/.local/share/aGoldenTimer/localstorage/http_localhost_<port>.localstorage` | a version before 1.4's storage (SQLite), read from a copy                                                     |

## Between main and preload

| Channel          | Kind | What                                                                                      |
| ---------------- | ---- | ----------------------------------------------------------------------------------------- |
| `timer-old`      | sync | Linux: `{ from, items }` of the old storage, or `null` (already done, none, or not Linux) |
| `timer-old-done` | sync | the preload filled the page's storage from `from`: noted in `moved-from-old-timer.txt`    |

Both answer only the page itself (`isTrustedSender`). The page's own calls and `trayOpt`: [host-bridge.md](../svelte-app/docs/host-bridge.md).

| Command                                                                       | What                                                              |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `npx turbo run test typecheck lint --filter=@agoldenhub/golden-timer-desktop` | its tests, types and lint                                         |
| `npx turbo run start --filter=@agoldenhub/golden-timer-linux-appimage`        | build all, open the app (uses your real `~/aGolden/aGoldenTimer`) |

Generated, git-ignored: `out/`.
