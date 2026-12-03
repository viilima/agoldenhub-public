# @agoldenhub/desktop-kit (packages/desktop-kit)

The Electron main-process code every aGolden desktop app shares, so a fix reaches every app. aGoldenHub's main process ([@agoldenhub/desktop](../desktop/README.md)) depends on it at run time; any other aGolden app's main process can too. ES modules; the only runtime dependency besides Electron is [@agoldenhub/types](../types/README.md). Used by aGoldenHub ([@agoldenhub/desktop](../desktop/README.md)), aGoldenNoise ([@agoldenhub/golden-noise-desktop](../../apps/golden-noise/desktop/README.md)) and aGoldenTimer ([@agoldenhub/golden-timer-desktop](../../apps/golden-timer/desktop/README.md)).

## What belongs here

Main-process code a second aGolden desktop app would otherwise copy, with **no app in it**: no app names, catalog, `HubInfo`, repos or words about one app. What differs per app (its name, its page's URL, its icon, its repo and file names) is passed in. Importing a module starts nothing: every listener, window and timer starts from a function the app calls. The folders are the same layers as the hub's, with the same rules ([architecture](docs/architecture.md)).

## Exports

Each layer is its own entry point, so an app's layer imports only the kit layers it may use, and code without Electron (`base`) loads in plain Node. What each name does and what an app passes in: [architecture → Modules](docs/architecture.md#modules).

| Export                               | Names                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@agoldenhub/desktop-kit/base`       | no Electron: `PRELOAD`, `LNX`, `START_HIDDEN`, `fill`, `readJson` / `readJsonSync`, `readJsonKept` / `readJsonKeptSync`, `keepBackup`, `recover` / `recoverSync`, `isFile` / `isDir` / `exists`, `writeFileAtomic` / `writeFileAtomicSync`, `sha256File`, `mapLimit`, `serial`, `sys32`, `spawnDetached`, `cmdSafe`, `run`; the page trust checks `createRouter`, `argStr`, `argBool`, `isTrustedSender`, `isInternalNavigation`, `isWebUrl` |
| `@agoldenhub/desktop-kit/platform`   | `claim`, `box` (the app's own pop-up), `self` / `file` / `ownFile` / `clean`, `parseRegQuery` / `runEntryExe`, `linux`, `startAtSignIn` / `startsAtSignIn` / `HIDDEN_ARGS`, `setupHome` / `moveInto` / `homeDir` / `homeBase` / `homeName`                                                                                                                                                                                                   |
| `@agoldenhub/desktop-kit/core`       | `pageRun`, `download` / `redirectTarget`, `asRelease` / `releaseFile` / `latestRelease` / `failMessage` / `retryAfterMs` / `githubHeaders` / `githubGet`, `servePage` / `servedFile` / `isPageHost`, `vaultGet` / `vaultSet` / `canEncrypt`                                                                                                                                                                                                  |
| `@agoldenhub/desktop-kit/actions`    | `fetchChecked` / `ChecksumError`, `replaceSelf` / `updateScript`                                                                                                                                                                                                                                                                                                                                                                             |
| `@agoldenhub/desktop-kit/shell`      | `noSpellcheck`, `textSizeKeys`, `secureWindow`, `attach` / `prepare` / `close` / `okToQuit` / `tuck` / `appName` / `extend` / `trayWritten`, `trayIcon`, `wireDanger`                                                                                                                                                                                                                                                                        |
| `preload.cjs` (a file, by `PRELOAD`) | the page's bridge every app's window loads: `window.HUBW.call(name, args)` over the `hub` channel, `window.trayOpt(value)` over `tray-opt`                                                                                                                                                                                                                                                                                                   |

## Commands

| Command                                                                                                 | What                                                                       |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `npx turbo run build --filter=@agoldenhub/desktop-kit`                                                  | `tsc` (`src/` → `out/`, with `.d.ts`)                                      |
| `npx turbo run lint typecheck test build --filter=...@agoldenhub/desktop-kit --output-logs=errors-only` | the kit and every app built on it (the leading dots: "and its dependents") |
| `npm run test -w @agoldenhub/desktop-kit`                                                               | Vitest in Node (no Electron); tests live in `tests/`                       |
| `npm run typecheck -w @agoldenhub/desktop-kit` / `lint`                                                 | `src/`, `tests/` and `preload.cjs` / ESLint                                |

Generated, git-ignored: `out/`. Packing it into an app: [packaging.md](../desktop/docs/packaging.md#what-goes-into-the-asar).

## Docs

- [docs/architecture.md](docs/architecture.md): folders and layer rules, what each module does, what an app passes in
