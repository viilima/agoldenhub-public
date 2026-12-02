# Desktop packaging and releases

How the desktop apps go from source to `aGoldenHub.exe` / `aGoldenHub.AppImage`, and how CI publishes releases (APK included). The turbo task graph behind the commands is in [docs/monorepo.md](../../../docs/monorepo.md).

## Build chain

`npm run dist` (or `dist:linux`) at the root runs, in order:

1. `@agoldenhub/types` build: `tsc` → `packages/types/dist/`.
2. `@agoldenhub/app-store-svelte-app` build: `vite build` → `apps/app-store/svelte-app/build/index.html` plus `static/` files.
3. `@agoldenhub/desktop-kit` build: `tsc` → `packages/desktop-kit/out/`.
4. `@agoldenhub/desktop` build: `tsc` → `packages/desktop/out/` (with `.d.ts`, for the apps), then [scripts/copy-page.mjs](../scripts/copy-page.mjs): empties `page/`, copies `apps/app-store/svelte-app/build/` into it, and copies the app icons (`apps/app-store/svelte-app/src/lib/assets/apps/*.png`) to `page/apps/` (the page has them inlined; the tray menu and Linux app menu need files). It fails if the ui build is missing.
5. The app's build: `tsc` → `apps/app-store/windows/out/main.js` (or `apps/app-store/linux-appimage/out/main.js`).
6. The app's `dist`: `electron-builder --win` in [apps/app-store/windows](../../../apps/app-store/windows/README.md) (portable x64 → `apps/app-store/windows/dist/aGoldenHub.exe`) or `--linux` in [apps/app-store/linux-appimage](../../../apps/app-store/linux-appimage/README.md) (AppImage x64 → `apps/app-store/linux-appimage/dist/aGoldenHub.AppImage`).

## electron-builder settings

[electron-builder.base.cjs](../electron-builder.base.cjs) (exported as `@agoldenhub/desktop/electron-builder`) has two layers:

- `desktopBase({ appId, productName, name, files? })`: what every desktop app shares: its ids, `files` (the app's `out/**/*.js`, minus sources, maps and types of any `@agoldenhub/*` package it ships), `directories`, `publish: null` (electron-builder never uploads; CI does), and `extraMetadata.name`, the plain name of the packaged app (package names are scoped, which electron-builder can't use for the Linux program or snap names). `files` adds patterns. Apps made by [`turbo gen app`](../../../CLAUDE.md#starting-a-new-app) use it directly, with `files: ['page/**']`; they list `@agoldenhub/desktop` as a devDependency, so none of the hub's code is packed.
- `base`: aGoldenHub's, `desktopBase()` with the hub's names (`name: 'agoldenhub'`), plus `update-config.json` and this package's page (without `page/icon.ico`; `page/_app/version.json` stays, because SvelteKit fetches it whenever the window gets the focus). `pageFile(name)` gives the path of an icon in `page/`.

Each app's `electron-builder.config.cjs` spreads `base` and adds its target. Its `dist` script passes it with `--config` (electron-builder didn't pick the file up on its own):

| App                                                                                                 | Adds                                                                                                                        |
| --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| [apps/app-store/windows](../../../apps/app-store/windows/electron-builder.config.cjs)               | `win` (portable x64, `page/icon.ico`), `portable` (artifact and unpack names), `afterPack`, `extraResources`                |
| [apps/app-store/linux-appimage](../../../apps/app-store/linux-appimage/electron-builder.config.cjs) | `linux` (AppImage x64, `page/icon.png`, category, artifact name, `syncDesktopName`); `desktopName` is in its `package.json` |

Both keep `productName` `aGoldenHub`, so Electron's `userData` folder (where `hub.json` lives) is the same as before the split.

## What goes into the asar

`base.files` lists what is packed. The app's own folder gives `out/**/*.js` (its `main.js`) and `update-config.json` (GitHub token; CI writes it; missing locally is fine). Workspace packages come in as production dependencies under `node_modules/@agoldenhub/`:

| Included                                                                     | Why                                                                                                   |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `desktop/out/**/*.js`                                                        | the main process                                                                                      |
| `desktop/page/index.html`, `page/*.json`, `page/icon.png`, `page/apps/*.png` | the page, `catalog.json` / `admin-can.json`, icons                                                    |
| `desktop-kit/out/**/*.js`, `desktop-kit/preload.cjs`                         | the shared main-process code (`@agoldenhub/desktop-kit`) and the page bridge every app's window loads |
| `types/dist/*.js`                                                            | a runtime dependency of both                                                                          |

Excluded from every workspace package: `src`, `.turbo`, `tsconfig*.json`, `eslint.config.js`, `vitest.config.ts`, `tests`, `docs`, `scripts`, `README.md`, `electron-builder.base.cjs`, every `*.map` / `*.d.ts`, and `page/icon.ico`. A new runtime dependency on another workspace package must build to plain JS and stay within these rules.

At run time the page is found relative to this package ([base/index.ts](../src/base/index.ts)) and the preload relative to the kit (`PRELOAD`, [desktop-kit base/index.ts](../../desktop-kit/src/base/index.ts)); `update-config.json` and the helper's development copy relative to `app.getAppPath()`, the app's folder.

Outside the asar (Windows only):

- `extraResources`: `apps/app-store/windows/native/aghelper.exe` → `resources/native/` (skipped when it wasn't built).
- `afterPack` ([apps/app-store/windows/ag-afterpack.cjs](../../../apps/app-store/windows/ag-afterpack.cjs)): writes `resources/app-files.json`, the list of every shipped file with its size and SHA-256. The Danger zone's Uninstall of an unzipped copy deletes only files that still match this list.

## Native helper

The Windows helper is built from source, never committed as a binary: [apps/app-store/windows/helper/AgHelper.cs](../../../apps/app-store/windows/helper/AgHelper.cs) is compiled by [helper/build.cjs](../../../apps/app-store/windows/helper/build.cjs) with the C# compiler that ships with Windows (.NET Framework 4 `csc.exe`, x64, `winexe`) into `apps/app-store/windows/native/aghelper.exe`.

```sh
npm run helper -w @agoldenhub/app-store-windows   # Windows only
```

At run time the app uses `resources/native/aghelper.exe` when packaged, else `native/aghelper.exe` in the app's folder, else runs without it. Its protocol: [architecture.md](architecture.md#windows-helper).

## Versions

aGoldenHub has one version, [semver](https://semver.org) `MAJOR.MINOR.PATCH`, set by hand in every app's `package.json`: [windows](../../../apps/app-store/windows/package.json), [linux-appimage](../../../apps/app-store/linux-appimage/package.json), [android](../../../apps/app-store/android/package.json) (`app/build.gradle` reads it as `versionName`) and [packages/desktop](../../package.json). It is what `app.getVersion()` answers. [.github/version.mjs](../../../.github/version.mjs) prints it and fails unless all four are the same valid `MAJOR.MINOR.PATCH`; it lists the files to change.

Bump it in the change that should be released: PATCH for fixes, MINOR for new features that keep everything working, MAJOR when something a user or another app relies on changes (settings, folders, the `status` contract). The release tag is `v<version>` (`v2.0.0`). A push to `main` whose version is already released builds nothing. Android's `versionCode` stays the CI run number, so every APK installs over the one before.

A planned release is gathered on a release branch named `release/v<version>` (`release/v2.1.0`), branched from `main`: the work for that version is merged into it, it is kept up to date with `main`, and one pull request takes it into `main`, whose push builds the release.

## CI

Two workflows: one checks, the other releases.

[.github/workflows/ci.yml](../../../.github/workflows/ci.yml) (**CI**) runs on every pull request, on manual dispatch, and as the first step of the release workflow. Set up as in [Turborepo's GitHub Actions guide](https://turborepo.dev/docs/guides/ci-vendors/github-actions). **Job `check`** (ubuntu-latest, 30 min timeout): checkout with `fetch-depth: 2`, `node .github/version.mjs` (fails on a bad version), turbo's remote cache on Vercel signed in by OIDC ([monorepo.md → Caching](../../../docs/monorepo.md#caching)), Node 26 with npm's download cache via `setup-node`, `npm clean-install`, then `npm run lint`, `check-format`, `typecheck`, `test:workspaces` and `e2e`. A new push to a pull request cancels its older run.

[.github/workflows/build.yml](../../../.github/workflows/build.yml) (**Build apps**) runs on push to `main` (changes to `*.md` only don't trigger it) and on manual dispatch.

**Job `ci`**: calls `ci.yml`. **Job `version`** (ubuntu-latest): `node .github/version.mjs`; `build` and `linux` run only when tag `v<version>` doesn't exist yet and `ci` passed.

**Job `build`** (windows-latest):

1. Node 26, `npm clean-install`, `npx turbo run build`.
2. Java 17 + Gradle 8.9; the signing key from secrets (`PUBLIC_KEYSTORE_*`), or a one-off key with a warning (such an APK can't update an earlier install).
3. `npm run apk` → `aGoldenHub.apk`.
4. Writes `apps/app-store/windows/update-config.json`, `npm run helper -w @agoldenhub/app-store-windows`, `npm run dist` → `aGoldenHub.exe`.
5. Release notes: [.github/RELEASE-NOTES.md](../../../.github/RELEASE-NOTES.md), the files changed since the previous release, SHA-256 sums, VirusTotal links (with `VIRUSTOTAL_API_KEY`), and `gh attestation verify` commands.
6. Build provenance attestation, `gh release create v<version>` with the APK and EXE, then deletes all but the 3 newest releases.

**Job `linux`** (ubuntu-latest, after `build`): the same steps for `apps/app-store/linux-appimage` with `npm run dist:linux`, attests the AppImage, uploads it to the same release and appends a Linux section to its notes.

User-facing release text goes in [.github/RELEASE-NOTES.md](../../../.github/RELEASE-NOTES.md) (this release) and [CHANGELOG.md](../../../CHANGELOG.md) (history).
