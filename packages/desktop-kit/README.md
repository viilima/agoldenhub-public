# @agoldenhub/desktop-kit (packages/desktop-kit)

The Electron main-process code every aGolden desktop app shares, so a fix reaches every app. aGoldenHub's main process ([@agoldenhub/desktop](../desktop/README.md)) depends on it at run time; any other aGolden app's main process can too. ES modules; the only runtime dependency besides Electron is [@agoldenhub/types](../types/README.md).

## What belongs here

Main-process code a second aGolden desktop app would otherwise copy, with **no app in it**: no app names, catalog, `HubInfo`, repos or words about one app. What differs per app (its name, its page's URL, its icon, its repo and file names) is passed in. Importing a module starts nothing: every listener, window and timer starts from a function the app calls. The folders are the same layers as the hub's, with the same rules ([architecture](docs/architecture.md)).

## Exports

Each layer is its own entry point, so an app's layer imports only the kit layers it may use, and code without Electron (`base`) loads in plain Node:

| Export                             | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@agoldenhub/desktop-kit/base`     | no Electron: `LNX`, `START_HIDDEN`, `fill`, `readJson` / `readJsonSync`, `isFile` / `isDir` / `exists`, `writeFileAtomic` / `writeFileAtomicSync`, `mapLimit`, `serial`, `sys32`, `spawnDetached`, `cmdSafe`, `run`; the page trust checks `createRouter`, `argStr`, `argBool`, `isTrustedSender`, `isInternalNavigation`, `isWebUrl` ([security.ts](src/base/security.ts))                                                                                                                                                                                                                                                                                                                             |
| `@agoldenhub/desktop-kit/platform` | operating-system concerns: `claim(app, name)` (one copy at a time: a second copy offers to show or force-close the first, [single.ts](src/platform/single.ts)), `self` / `file()` / `clean()` (this app's own portable .exe or AppImage, checked, and its variables taken out of the environment, [self.ts](src/platform/self.ts)), `parseRegQuery` / `runEntryExe` (`reg query` output, [registry.ts](src/platform/registry.ts)), `linux` (running programs, starting and replacing AppImages, app-menu and autostart entries, [linux.ts](src/platform/linux.ts)), `startAtSignIn(name, file, on)` (Start with Windows / Start when I sign in, with `--hidden`, [startup.ts](src/platform/startup.ts)) |
| `@agoldenhub/desktop-kit/core`     | logic with no windows of its own: `pageRun(win, js)` (one line of JavaScript in the page, if the window is there; never throws, [page.ts](src/core/page.ts))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

## Commands

| Command                                                                                                 | What                                                                       |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `npx turbo run build --filter=@agoldenhub/desktop-kit`                                                  | `tsc` (`src/` → `out/`, with `.d.ts`)                                      |
| `npx turbo run lint typecheck test build --filter=...@agoldenhub/desktop-kit --output-logs=errors-only` | the kit and every app built on it (the leading dots: "and its dependents") |
| `npm run test -w @agoldenhub/desktop-kit`                                                               | Vitest in Node (no Electron); tests live in `tests/`                       |
| `npm run typecheck -w @agoldenhub/desktop-kit` / `lint`                                                 | `src/` and `tests/` / ESLint                                               |

Generated, git-ignored: `out/`. Packing it into an app: [packaging.md](../desktop/docs/packaging.md#what-goes-into-the-asar).

## Docs

- [docs/architecture.md](docs/architecture.md): folders and layer rules, what each module does, what an app passes in
