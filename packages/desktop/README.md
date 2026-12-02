# @agoldenhub/desktop (packages/desktop)

The Windows and Linux app's code: an Electron main process around the page from [apps/app-store/svelte-app](../../apps/app-store/svelte-app/README.md) (the same page the Android app shows). It finds the aGolden apps installed on this computer, asks GitHub for their newest releases, installs, updates, opens and uninstalls them, and adds a tray icon and update notifications. ES modules; its runtime dependencies besides Electron are [@agoldenhub/desktop-kit](../desktop-kit/README.md) (what every aGolden desktop app shares) and [@agoldenhub/types](../types/README.md).

It doesn't run or package on its own. Two apps do, each with a three-line `main.ts` that calls `clean()` then `start()` from here, and their own electron-builder target:

- [apps/app-store/windows](../../apps/app-store/windows/README.md): the portable `aGoldenHub.exe` (plus the Windows helper program and `afterPack`)
- [apps/app-store/linux-appimage](../../apps/app-store/linux-appimage/README.md): `aGoldenHub.AppImage`

The code still checks `process.platform` where Windows and Linux differ ([architecture](docs/architecture.md)); the apps differ only in packaging.

## Exports

| Export                                      | What                                                                                                                                                             |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.` → `clean()`, `start()`                  | `clean()` removes this app's portable/AppImage variables from the environment; `start()` starts everything ([shell/start.ts](src/shell/start.ts))                |
| `./electron-builder` → `{ base, pageFile }` | [electron-builder.base.cjs](electron-builder.base.cjs): the settings both apps share, and `pageFile(name)` for icons in `page/` ([packaging](docs/packaging.md)) |

## Commands

| Command                                            | What                                                                                                                                                                                                                                                                                                                                  |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npx turbo run build --filter=@agoldenhub/desktop` | `tsc` (`src/` → `out/`, with `.d.ts`), then [scripts/copy-page.mjs](scripts/copy-page.mjs) copies the ui build into `page/`. Needs `@agoldenhub/app-store-svelte-app` built first, which turbo does.                                                                                                                                  |
| `npm run typecheck -w @agoldenhub/desktop`         | `src/`, `tests/`, and the CommonJS / script files ([tsconfig.cjs.json](tsconfig.cjs.json))                                                                                                                                                                                                                                            |
| `npm run lint -w @agoldenhub/desktop`              | ESLint                                                                                                                                                                                                                                                                                                                                |
| `npm run test -w @agoldenhub/desktop`              | Vitest in Node (no Electron); tests live in `tests/`                                                                                                                                                                                                                                                                                  |
| `npx agoldenhub-start <app>` (repo root)           | builds and runs `apps/<app>`'s desktop shell for this system (`<app>-windows` on Windows, `<app>-linux-appimage` elsewhere) through turbo's `start` task. A bin of this package ([scripts/start.mjs](scripts/start.mjs), which also exports `desktopWorkspace(app, platform)`); the root `npm start` is `agoldenhub-start app-store`. |

Running and packaging: `npm start`, `npm run dist`, `npm run dist:linux` at the root ([CLAUDE.md](../../CLAUDE.md#using-the-monorepo)).

Generated, git-ignored: `out/`, `page/`.

## Docs

- [docs/architecture.md](docs/architecture.md): folders and layer rules, start-up, IPC and security, data on disk
- [docs/packaging.md](docs/packaging.md): build → copy-page → electron-builder (shared base, per-app config), what goes into the asar, the native helper, CI releases
- The page's side of the bridge (call names, `trayOpt`, page functions): [apps/app-store/svelte-app/docs/host-bridge.md](../../apps/app-store/svelte-app/docs/host-bridge.md)
- What `status` returns: [apps/app-store/svelte-app/docs/contract.md](../../apps/app-store/svelte-app/docs/contract.md)
