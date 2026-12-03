# Nix

[flake.nix](../flake.nix) at the repo root is where the repo is built by Nix. Today it holds the pinned Android toolchain ([android-testing.md](android-testing.md)) and each app's page; the migration below moves the desktop and Android builds into it too, one step at a time. The npm side is [nix/npm.nix](../nix/npm.nix).

## What the flake has now

| Output                                    | What                                                                                           |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `devShells.x86_64-linux.android`          | What an APK build needs: JDK 17, Gradle 9, Node, the Android SDK. `npm run apk` and CI use it. |
| `devShells.x86_64-linux.android-emulator` | The same plus the emulator and an Android 14 image, for `nix/android/try-app.sh`.              |
| `packages.x86_64-linux.<app>-page`        | That app's page (`app-store`, `golden-timer`, `golden-noise`): its svelte-app's `build/`.      |
| `packages.x86_64-linux.node-modules`      | `node_modules` for the whole workspace, which every page build uses.                           |

The flake is read as a git flake: only tracked files count, so `git add` a new or renamed file before `nix build` or `nix develop` sees it. (A `path:` ref would copy `node_modules` and `.worktrees` into the store.) [flake.lock](../flake.lock) is updated by Dependabot monthly ([monorepo.md](monorepo.md)).

## The migration

Goal: every artifact (each app's page, the Electron apps, the APKs) is a flake output, so `nix build .#<name>` builds it the same way on any machine and in CI, and Cachix keeps the results.

- **npm dependencies**: nixpkgs' `importNpmLock` reads `package-lock.json` and fetches each package as its own fixed-output derivation, so there is no `npmDepsHash` to update when the lockfile changes. `node-modules` installs them once, from a source holding only `package.json`, `package-lock.json`, `.npmrc` and each workspace's `package.json`: a code change doesn't reinstall.
- **Turborepo stays for development** (`npm run dev`, `test`, the remote cache); the Nix builds call each package's build script directly, in dependency order.
- **APKs**: Gradle's downloads are pinned with nixpkgs' `mitmCache` (a lock file of every artifact Gradle fetched), the page comes in from its own derivation.

Steps, each a pull request into the `migration/nix` branch:

1. Root flake (done): the Android toolchain moves from `nix/android/` to the root `flake.nix`.
2. Shared npm dependencies and each app's page as `packages.<system>.<app>-page` (this step). CI's `nix-pages` job builds them and fills the cache.
3. The Electron apps for Linux (a Nix package; whether the AppImage also comes from Nix is decided then).
4. The APKs, with `mitmCache`.
5. CI builds the flake outputs; the hand-written build steps they replace go.

### How a page builds

- Its source is the app's svelte-app workspace plus the `@agoldenhub` workspaces it depends on (read from their `package.json`, transitively), so a change elsewhere in the repo doesn't rebuild it. Those dependencies build first (`npm run build --if-present -w`), as turbo's `^build` would.
- `node_modules` comes from `node-modules`, entry by entry as symlinks into the store; only `node_modules/@agoldenhub` is copied, because its links are relative and must point into the page's own source.
- The output matches turbo's build except `_app/version.json` (SvelteKit stamps the build time, so it is not bit-for-bit reproducible) and Svelte's scoped CSS class hashes (derived from file paths, consistent within the build).

### Hooks so far

What `importNpmLock` doesn't do on its own, all in [nix/npm.nix](../nix/npm.nix):

- **Workspace links**: it turns `node_modules/@agoldenhub/*` (links to `packages/…`, `apps/…`) into read-only copies of the source. They are put back as links in the lock it produces, so npm links the workspaces as `npm ci` does. They dangle inside `node-modules` (the source isn't there), hence `dontCheckForBrokenSymlinks`.
- **Install scripts**: none run (`npm rebuild --ignore-scripts`). The lock's packages with one are the end-to-end test drivers (`edgedriver`, `geckodriver`), Windows' installer (`electron-winstaller`), `esbuild` (its platform binary is an optional dependency anyway) and `fsevents` (macOS).
- **Other platforms' binaries**: optional platform packages (`@esbuild/*`, `lightningcss-*`, `@rolldown/binding-*`, …) are all fetched, for every OS. npm installs only Linux's; the rest is a one-time download, then cached.

### Branches

All migration work lands on one branch, `migration/nix`, through pull requests from short branches (`migration/nix-<step>`) based on it. CI runs on pull requests into `migration/**` as into `main`. When the migration is done, `migration/nix` is rebased onto `main` and merges through one pull request with a passing **CI ok**.

### If per-package hooks become necessary: dream2nix

`importNpmLock` treats every npm package the same: fetch the tarball, run `npm ci` with it. That fits while the dependencies are plain JavaScript. It stops fitting when packages need their own handling inside the Nix build, for example:

- a package's install script downloads a binary (Electron, Playwright browsers, `esbuild`/`sharp`-style platform packages that aren't already split into optional dependencies),
- a native module needs build inputs or patches (`node-gyp` with system libraries),
- one package needs a different source or an override that the others must not get.

[dream2nix](https://github.com/nix-community/dream2nix) builds each npm package as its own derivation, with per-package overrides, so such a hook can target one package. Its API has been unstable and its development slow, so it is not the default here; switch to it (or to per-package `overrideAttrs` around `importNpmLock`) when hooks like the ones above pile up.
