# aGoldenNoise desktop architecture

The main process in [src/](../src/), compiled to `out/`. Its layers and rules are the hub's ([layer rules](../../../../packages/desktop/docs/architecture.md#layer-rules)): **base → platform → core → actions → shell**, each folder importing only the folders below it through their `index.ts`, and only kit layers at or below its own. Importing a file starts nothing; everything starts from `start()`.

## Folders

| Path                              | What                                                                                                                                                                                            |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [src/base/](../src/base/)         | the app's names (`APP_NAME`, `APP_ID`, `REPO`, `ASSET`, `HTTP_ALLOWED`, `ICON`), `state` (the window, quitting), the kit's helpers and trust checks                                             |
| [src/platform/](../src/platform/) | the kit's platform layer (one copy, own file, own folder, start at sign-in), `ownFile()` (the .exe / AppImage started at sign-in) and `portableFile()` (the downloaded file an update replaces) |
| [src/core/](../src/core/)         | `save` (the sound file), `http` (the Claude request), `github` (headers, the CI token), `page` (where the page is, `tellPage` for progress), the kit's vault                                    |
| [src/actions/](../src/actions/)   | `calls` (the call table on the `hub` channel), `update` (its own updates)                                                                                                                       |
| [src/shell/](../src/shell/)       | `start` (start-up and quit), `window` (the kit's secure window, tray options, the X, a `--hidden` start)                                                                                        |

## Start-up

`start()` ([shell/start.ts](../src/shell/start.ts)), called by a shell's `main.ts` after `clean()`:

1. `setupHome()` (kit): `~/aGolden/aGoldenNoise/Settings` (`C:\Users\<you>\aGolden\aGoldenNoise\Settings`) becomes `userData`; the first time, the old `%APPDATA%\aGoldenNoise` / `~/.config/aGoldenNoise` is copied there, checked, and removed (a copy that fails half way is cleared and tried again next start). First, because the next step writes into `userData`.
2. No spell-check download; Ctrl + / − / 0 to the page.
3. `claim()`: one copy at a time. `setAppUserModelId(APP_ID)`.
4. `registerCalls()`: the `hub` channel. Once Electron is ready, `createWindow()` ([shell/window.ts](../src/shell/window.ts)): the kit's `secureWindow()` (480 × 860, sound not throttled in the background, autoplay allowed), the page from `page/index.html` in the shell's folder, the kit's `attach()` with Start at sign-in on `trayOpt` and the Danger zone on the app's own folder, and "This app's folder" (`appdir`) as that folder. Started with `--hidden`, the window is tucked away (tray or minimized).
5. Quit: waits for `tray.json`'s writes; a sound file still being written is closed and deleted (`will-quit`).

## Calls

Every call goes through the kit's `createRouter` on the `hub` channel, answered only when the sender is the page (`isTrustedSender`); arguments are read with `argStr` or checked by type. Answers and error codes: [host-bridge.md](../../svelte-app/docs/host-bridge.md).

| Call                            | Handled in                                                                       | Notes                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `info`                          | [actions/calls.ts](../src/actions/calls.ts)                                      | `{ version, platform, canShow: true }`                                                                                                                                                                                                                                                                                                      |
| `saveBegin`                     | [actions/calls.ts](../src/actions/calls.ts), [core/save.ts](../src/core/save.ts) | native save dialog in Music with the suggested name (its folder part dropped); `{ cancelled: true }`; `picker` / `open` (also while another `saveBegin` is still opening its file). An unfinished file from before is deleted                                                                                                               |
| `saveAppend`                    | [core/save.ts](../src/core/save.ts)                                              | `bytes` must be a `Uint8Array`                                                                                                                                                                                                                                                                                                              |
| `saveFlush`                     | [core/save.ts](../src/core/save.ts)                                              | `times` an integer 1…1 000 000; progress through `window.saveProgress`; `full` / `toobig` / `write`; `stopped` when cancelled meanwhile                                                                                                                                                                                                     |
| `saveEnd`                       | [core/save.ts](../src/core/save.ts)                                              | waits for a flush on its way, then synced to the disk (a failed sync answers `write` / `full`, never `{ path }`), closed, `{ path }`                                                                                                                                                                                                        |
| `saveCancel`                    | [core/save.ts](../src/core/save.ts)                                              | waits for a flush on its way, deletes the file; nothing after `saveEnd` or a second time                                                                                                                                                                                                                                                    |
| `saveShow`                      | [actions/calls.ts](../src/actions/calls.ts)                                      | the last finished file in its folder                                                                                                                                                                                                                                                                                                        |
| `claudeKey`                     | [core/claude.ts](../src/core/claude.ts)                                          | `{ key }` keeps it (trimmed, `''` removes it) in the kit's [vault](../../../../packages/desktop-kit/src/core/vault.ts) (`userData/vault.json`) under `agn.spkKey`; answers `{ has, safe? }`, never the key; `write`                                                                                                                         |
| `claude`                        | [core/claude.ts](../src/core/claude.ts), [core/http.ts](../src/core/http.ts)     | `{ request }` sent to `https://api.anthropic.com/v1/messages` with the kept key (no other host, port or user), redirects not followed, 3 min, 200 000 characters at most; `{ status, answer }`; `no-key` / `too-long` / `not-allowed` / `network`                                                                                           |
| `updateCheck` / `updateInstall` | [actions/update.ts](../src/actions/update.ts)                                    | `SirGoldenTaco/agoldennoise-public`, `aGoldenNoise.exe` / `aGoldenNoise.AppImage`; SHA-256 and size required and checked, GitHub hosts only; progress through `window.updateProgress`; a second `updateInstall` while one runs shares its answer; `network`, `http-<status>`, `bad-answer`, `checksum`, `not-portable`, `no-asset`, `write` |

`trayOpt` (the kit's `tray-opt` channel): `{ min, close, ask, start }`, the Danger zone (`danger`: one Uninstall, which empties `~/aGolden/aGoldenNoise` except `Files` unless ticked, and takes the .exe only when it is inside; Reset empties `Settings`; both take the app out of starting at sign-in first, and delete a half-written sound file before the app exits) and `appdir`.

## Data on disk: the same as the released app

| Where                                                                | What                                                                                                                                                |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `~/aGolden/aGoldenNoise/Settings` (`userData`)                       | Chromium's data, including the page's `localStorage` (`agn.s`: sounds, history, speakers); `tray.json`, `window.json`, `running.json`, `vault.json` |
| `vault.json`                                                         | `{ "agn.spkKey": "<base64 of safeStorage's encrypted bytes>" }`, the released format                                                                |
| `update-config.json` (the shell's folder, the asar root when packed) | `{ token }` for GitHub, written by CI, optional                                                                                                     |

The page is loaded with `loadFile()`, as the released app did: its origin is `file://` wherever the file sits, so `localStorage` in the same `userData` is found. The app's name (`productName` `aGoldenNoise`), id and file names are the released ones.

## Tests

`apps/golden-noise/desktop/tests/`, mirroring `src/`, in Node without Electron: the sound file (real files in a temporary folder), the Claude request's address check, the update's answers and error codes, and the call table (Electron mocked). The kit's parts are tested in [packages/desktop-kit](../../../../packages/desktop-kit/docs/architecture.md#tests).
