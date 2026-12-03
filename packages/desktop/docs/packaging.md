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

- `desktopBase({ appId, productName, name, files? })`: what every desktop app shares: its ids, `files` (the app's `out/**/*.js`, minus sources, maps and types of any `@agoldenhub/*` package it ships), `directories`, `publish: null` (electron-builder never uploads; CI does), and `extraMetadata.name`, the plain name of the packaged app (package names are scoped, which electron-builder can't use for the Linux program or snap names). `files` adds patterns. Apps made by [`turbo gen app`](../../../docs/claude/new-app.md) use it directly, with `files: ['page/**']`; they list `@agoldenhub/desktop` as a devDependency, so none of the hub's code is packed.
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

aGoldenHub has one version, [semver](https://semver.org) `MAJOR.MINOR.PATCH`, in every app's `package.json`: [windows](../../../apps/app-store/windows/package.json), [linux-appimage](../../../apps/app-store/linux-appimage/package.json), [android](../../../apps/app-store/android/package.json) (`app/build.gradle` reads it as `versionName`) and [packages/desktop](../../package.json). It is what `app.getVersion()` answers. [.github/version.mjs](../../../.github/version.mjs) prints it and fails unless all four are the same valid `MAJOR.MINOR.PATCH`. Nobody edits it by hand: the release branch sets it ([Releases](#releases)).

PATCH for fixes, MINOR for new features that keep everything working, MAJOR when something a user or another app relies on changes (settings, folders, the `status` contract). The release tag is `v<version>` (`v2.1.0`). Android's `versionCode` is the CI run number, so every APK installs over the one before.

## Releases

Work lands in `main` through pull requests. Releasing is two steps:

```sh
git fetch origin && git push origin origin/main:refs/heads/release/v2.2.0   # 1. a release branch from main
# 2. merge the pull request "Release 2.2.0" that appears (after reading its CHANGELOG and release notes)
```

1. **Push `release/v<MAJOR>.<MINOR>.<PATCH>`.** [release-branch.yml](../../../.github/workflows/release-branch.yml) (**Release branch**) checks the name and that the version is above every `v*` tag, merges `main` in, sets the version in the four files and `package-lock.json`, and, when [CHANGELOG.md](../../../CHANGELOG.md) has no section for it yet, writes one and [.github/RELEASE-NOTES.md](../../../.github/RELEASE-NOTES.md) (the text at the top of the release) from the titles of the pull requests merged since the last release. It commits that, opens the pull request into `main` and starts CI on the branch (its own pushes start no workflow, so it starts ci.yml by hand). Edit the notes on the branch; each push runs it again and changes nothing already done. CHANGELOG uses `## 2.2` for `2.2.0` and `## 2.2.1` for a patch.
2. **Merge the pull request.** [release.yml](../../../.github/workflows/release.yml) (**Release**) runs CI on `main` again and, because the push merged `release/v<version>` (a branch of this repo) and tag `v<version>` is new, builds and publishes the release ([CI](#ci)).

The rules live in [.github/release.mjs](../../../.github/release.mjs) (tests: `node --test '.github/tests/*.test.mjs'`), and are enforced in four places:

| Mistake                                                        | Caught by                                                                                                                                                                                                                       |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| pushing to `main`                                              | the `main` ruleset (pull request and a passing **CI ok** required, no force push or deletion) and the [pre-push hook](../../../docs/monorepo.md#pre-push-hook); a push that gets through anyway is flagged by release.yml       |
| a branch under `release/` with another name, or an old version | release-branch.yml fails, the pre-push hook refuses it, and the pull request's `rules` job fails                                                                                                                                |
| changing the version outside a release branch                  | the pull request's `rules` job fails (`release.mjs pr`). If it reaches `main` anyway, release.yml corrects it: it creates `release/v<version>` from `main` and starts release-branch.yml, which opens the pull request to merge |
| merging untested code                                          | **CI ok** is required, and every push to a pull request runs CI; release.yml runs it again on `main` before building                                                                                                            |
| pushing a `v*` tag                                             | the pre-push hook and the tags ruleset; only release.yml creates (and prunes) tags                                                                                                                                              |

The rulesets are in [.github/rulesets/](../../../.github/rulesets/) as JSON (`15368` is the GitHub Actions app: the check's source, and the only one that may touch `v*` tags). Applied once by a repository admin, with the two settings that go with them:

```sh
R=viilima/agoldenhub-public
gh api -X POST "repos/$R/rulesets" --input .github/rulesets/main.json   # main: pull request + "CI ok", no force push
gh api -X POST "repos/$R/rulesets" --input .github/rulesets/tags.json   # v* tags: only the Release workflow
# the release pull request is opened by GITHUB_TOKEN; merged branches are deleted
gh api -X PUT "repos/$R/actions/permissions/workflow" -f default_workflow_permissions=read -F can_approve_pull_request_reviews=true
gh api -X PATCH "repos/$R" -F delete_branch_on_merge=true
```

To change one later: `gh api "repos/$R/rulesets"` lists their ids, `gh api -X PUT "repos/$R/rulesets/<id>" --input …` replaces one.

## CI

Three workflows, all using [.github/actions/setup](../../../.github/actions/setup/action.yml): Node 26, turbo's remote cache on Vercel signed in by OIDC ([monorepo.md → Caching](../../../docs/monorepo.md#caching)), and `node_modules` restored from the Actions cache by OS and `package-lock.json` hash (so an unchanged lock skips `npm clean-install`; off on Windows, where workspace links are junctions).

[.github/workflows/ci.yml](../../../.github/workflows/ci.yml) (**CI**) runs on every push to a pull request into `main`, `release/**` or `migration/**` (long-running branches such as `migration/nix`, [nix.md](../../../docs/nix.md#branches)), by hand, from release-branch.yml, and as the first job of release.yml. A new push cancels the pull request's older run. Its jobs run side by side:

- **rules** (not on `main`): `node --test '.github/tests/*.test.mjs'`, `version.mjs`, `release.mjs pr <base> <head>` ([Releases](#releases)).
- **check**: `npm run check-format` first (seconds), `tsc -p tsconfig.json` for the root scripts, then `turbo run lint typecheck test` as one turbo run, so the three share their `^build` tasks and run in parallel, each restored from the remote cache when unchanged.
- **e2e**: `npm run e2e`, the built page in the runner's Chrome and Firefox.
- **android-toolchain** (not on `main`): builds the pinned Android toolchain, `.#android` in the root `flake.nix` ([android-testing.md](../../../docs/android-testing.md)), and pushes it to the Cachix cache. Nothing app-specific runs here, so it only rebuilds when `flake.lock` or the shell's definition changes; otherwise every path is already in the cache and it takes seconds.
- **android (app-store / golden-timer / golden-noise)** (not on `main`, after android-toolchain): each app's page, then a debug APK through `nix/android/apk.mjs` with `AGOLDEN_APK_TOOLCHAIN=nix`, so Gradle runs inside that toolchain (downloaded from the cache, never built here) and not in whatever the runner ships. `setup-gradle` only caches Gradle's own downloads (the Android Gradle plugin). The apps share the toolchain, so an Android Gradle plugin or Gradle update that breaks any of them fails on its pull request, not at release.
- **nix-pages** (not on `main`): each app's page built by Nix (`nix build .#<app>-page`, [nix.md](../../../docs/nix.md)), pushed to the Cachix cache, so the Nix build of the pages keeps working while the migration moves the release builds onto it.
- **CI ok**: fails when any of them failed or was cancelled. It is the one check the `main` ruleset requires.

[.github/workflows/release.yml](../../../.github/workflows/release.yml) (**Release**) runs on every push to `main` and by hand:

1. **ci** (ci.yml) and **plan**: `release.mjs main <merged branch>` with the head branch of the pull request the commit merged (GitHub's API) decides: release when it is `release/v<version>` and the tag is new; correct when the version changed without one; otherwise nothing. A commit that reached `main` without a pull request gets a warning.
2. After both, side by side: **apk** (ubuntu: the same Nix toolchain from the cache, the signing key from `PUBLIC_KEYSTORE_*` secrets or a one-off key with a warning, `npm run apk`), **exe** (windows: `update-config.json`, the helper, `npm run dist`) and **appimage** (ubuntu: `npm run dist:linux`). Each uploads its file as an artifact.
3. **publish**: build provenance attestation for the three files, VirusTotal (with `VIRUSTOTAL_API_KEY`), release notes ([.github/RELEASE-NOTES.md](../../../.github/RELEASE-NOTES.md), files changed since the previous release, SHA-256 sums, `gh attestation verify` commands), `gh release create v<version>` with all three, then deletes all but the 3 newest releases.

Nix and the cache come from [.github/actions/nix](../../../.github/actions/nix/action.yml): Nix with the `i686-linux` platform (the SDK's build-tools need a 32-bit `ncurses5`), and Cachix when the repository variable `CACHIX_NAME` is set. Only android-toolchain pushes, with the secret `CACHIX_AUTH_TOKEN`; the others only download, and on fork pull requests (no secrets) nothing is pushed. Without `CACHIX_NAME` everything still works, downloading from cache.nixos.org every run. To set the cache up:

```sh
# a Cachix cache: create it on app.cachix.org, then an auth token with write access to it
gh variable set CACHIX_NAME --body <cache-name>     # placeholder: your cache's name
gh secret set CACHIX_AUTH_TOKEN                     # paste the token when asked
```

[.github/workflows/badges.yml](../../../.github/workflows/badges.yml): the README badges, on every push to `main` ([monorepo.md → README badges](../../../docs/monorepo.md#readme-badges)).

User-facing release text goes in [.github/RELEASE-NOTES.md](../../../.github/RELEASE-NOTES.md) (this release) and [CHANGELOG.md](../../../CHANGELOG.md) (history).
