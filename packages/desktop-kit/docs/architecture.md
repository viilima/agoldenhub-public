# desktop-kit architecture

The kit is a library, not an app: it never starts by itself. An app's main process (aGoldenHub's [packages/desktop](../../desktop/docs/architecture.md)) imports it and calls it from its own `start()`.

## Folders

| Path                              | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [src/base/](../src/base/)         | small helpers (files written whole or not at all, one-at-a-time jobs, programs started by their full path or left running safely) and [security.ts](../src/base/security.ts), the trust boundary between a page and the machine. No Electron, no app.                                                                                                                                                                                                                                                                                                                                                                                       |
| [src/platform/](../src/platform/) | one file per operating-system concern: `self` (this app's own .exe / AppImage, never one inherited from the app that started it), `single` (one copy at a time, `running.json` in `userData`), `registry` (`reg query` parsing), `linux` (the Linux way of doing Windows things: `/proc` instead of tasklist, AppImages started without FUSE when there is none, `.desktop` entries quoted the Desktop Entry way and matched by the program their `Exec=` starts), `startup` (start at sign-in: Windows' login items, Linux's `~/.config/autostart`)                                                                                        |
| [src/core/](../src/core/)         | logic with no windows of its own: `page` (main → page: one line run in the page)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| [src/shell/](../src/shell/)       | the Electron side: `window` (`secureWindow()`: the page's window with every guard in place), `tray` (the window/tray options and `tray.json`, the window's place and `window.json`, the `tray-opt` channel and its extensions, the tray icon made as a last resort, keeping it shown next to the Windows clock), `tray-icon`, `danger` (the Danger zone: what it asks and answers) and `remove` (what it deletes: the app's own install folder, an unzipped copy's own files checked against `resources/app-files.json`, shortcuts and sign-in entries, and the one visible command window that deletes what is in use after the app quits) |

## Layer rules

The same as the hub's ([its layer rules](../../desktop/docs/architecture.md#layer-rules)): the folders are layers, and a folder imports only from folders below it, through their `index.ts`; files inside a folder import each other directly. Each layer is also a package entry point (`@agoldenhub/desktop-kit/base`…), and an app's layer imports only kit layers at or below its own.

- Importing a module never starts anything.
- Nothing names an app: an app's name, page URL, icon, repo and file names are parameters.
- `base/` touches neither Electron nor (except the file helpers it exists for) the disk, so it is unit-tested alone.
- Every file stays under 400 lines.

## Trust checks

`secureWindow()` ([shell/window.ts](../src/shell/window.ts)) applies the window's guards (no Node, sandbox, navigation, `window.open`, permissions); the IPC ones are the app's. How an app uses them on its window and its IPC channels: [the hub's IPC and security](../../desktop/docs/architecture.md#ipc-and-security). In short: `isTrustedSender(event, pageUrl)` on every IPC handler, `createRouter(table)` for the call table, `argStr` / `argBool` for every argument, `isInternalNavigation(url, pageUrl)` for every navigation, `isWebUrl` before handing a link to the system browser.

## Tests

`packages/desktop-kit/tests/`, mirroring `src/`, in Node without Electron (`npx turbo run test --filter=@agoldenhub/desktop-kit`). Code that needs Electron mocks it with `electronStub()` from [tests/support/fixtures.ts](../tests/support/fixtures.ts).
