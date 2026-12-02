# Monorepo build pipeline

npm workspaces (`apps/*`, `packages/*`) with [Turborepo](https://turborepo.com) running the tasks. The root scripts and day-to-day commands are in [CLAUDE.md](../CLAUDE.md#using-the-monorepo); this file explains what turbo does with them ([turbo.json](../turbo.json)).

## Workspaces and their dependencies

| Workspace                                 | Path                                                                              | Depends on (workspaces)                                                                  | Produces                                                |
| ----------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `@agoldenhub/tsconfig`                    | [packages/tsconfig](../packages/tsconfig/README.md)                               | none                                                                                     | nothing (JSON presets)                                  |
| `@agoldenhub/eslint-config`               | [packages/eslint-config](../packages/eslint-config/README.md)                     | none                                                                                     | nothing (JS config)                                     |
| `@agoldenhub/types`                       | [packages/types](../packages/types/README.md)                                     | tsconfig, eslint-config                                                                  | `dist/` (`build`)                                       |
| `@agoldenhub/svelte-components`           | [packages/svelte-components](../packages/svelte-components/README.md)             | types, page                                                                              | nothing: consumed as source                             |
| `@agoldenhub/page`                        | [packages/page](../packages/page/README.md)                                       | types                                                                                    | none (source, compiled by each page)                    |
| `@agoldenhub/app-store-svelte-app`        | [apps/app-store/svelte-app](../apps/app-store/svelte-app/README.md)               | types, svelte-components, page                                                           | `build/` (`build`)                                      |
| `@agoldenhub/desktop-kit`                 | [packages/desktop-kit](../packages/desktop-kit/README.md)                         | types                                                                                    | `out/` (`build`)                                        |
| `@agoldenhub/desktop`                     | [packages/desktop](../packages/desktop/README.md)                                 | desktop-kit, types; ui (devDependency, for its build and the contract types)             | `out/`, `page/` (`build`)                               |
| `@agoldenhub/app-store-windows`           | [apps/app-store/windows](../apps/app-store/windows/README.md)                     | desktop                                                                                  | `out/` (`build`); `dist/aGoldenHub.exe` (`dist`)        |
| `@agoldenhub/app-store-linux-appimage`    | [apps/app-store/linux-appimage](../apps/app-store/linux-appimage/README.md)       | desktop                                                                                  | `out/` (`build`); `dist/aGoldenHub.AppImage` (`dist`)   |
| `@agoldenhub/app-store-android`           | [apps/app-store/android](../apps/app-store/android/README.md)                     | ui (devDependency, for its build)                                                        | the APK (`apk`)                                         |
| `@agoldenhub/golden-timer-svelte-app`     | [apps/golden-timer/svelte-app](../apps/golden-timer/svelte-app/README.md)         | types, svelte-components                                                                 | `build/` (`build`)                                      |
| `@agoldenhub/golden-timer-windows`        | [apps/golden-timer/windows](../apps/golden-timer/windows/README.md)               | golden-timer-svelte-app, desktop (devDependencies)                                       | `out/` (`build`); `dist/aGoldenTimer.exe` (`dist`)      |
| `@agoldenhub/golden-timer-linux-appimage` | [apps/golden-timer/linux-appimage](../apps/golden-timer/linux-appimage/README.md) | golden-timer-svelte-app, desktop (devDependencies)                                       | `out/` (`build`); `dist/aGoldenTimer.AppImage` (`dist`) |
| `@agoldenhub/golden-timer-android`        | [apps/golden-timer/android](../apps/golden-timer/android/README.md)               | golden-timer-svelte-app (devDependency, for its build)                                   | the APK (`apk`)                                         |
| `@agoldenhub/golden-noise-svelte-app`     | [apps/golden-noise/svelte-app](../apps/golden-noise/svelte-app/README.md)         | types, svelte-components, page; app-store-svelte-app (devDependency: its `catalog.json`) | `build/` (`build`, with `lamejs.js`)                    |
| `@agoldenhub/golden-noise-desktop`        | [apps/golden-noise/desktop](../apps/golden-noise/desktop/README.md)               | desktop-kit, types                                                                       | `out/` (`build`)                                        |
| `@agoldenhub/golden-noise-windows`        | [apps/golden-noise/windows](../apps/golden-noise/windows/README.md)               | golden-noise-desktop; golden-noise-svelte-app, desktop (devDependencies)                 | `out/` (`build`); `dist/aGoldenNoise.exe` (`dist`)      |
| `@agoldenhub/golden-noise-linux-appimage` | [apps/golden-noise/linux-appimage](../apps/golden-noise/linux-appimage/README.md) | golden-noise-desktop; golden-noise-svelte-app, desktop (devDependencies)                 | `out/` (`build`); `dist/aGoldenNoise.AppImage` (`dist`) |
| `@agoldenhub/golden-noise-android`        | [apps/golden-noise/android](../apps/golden-noise/android/README.md)               | golden-noise-svelte-app (devDependency, for its build)                                   | the APK (`apk`)                                         |

A `devDependency` on a workspace exists only to order the builds: `^build` means "the `build` task of every workspace I depend on", so the desktop and Android apps get the ui built first.

## Tasks

| Task                               | `dependsOn`                                            |       Cached        | Notes                                                                                                                                                                                                            |
| ---------------------------------- | ------------------------------------------------------ | :-----------------: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `build`                            | `^build`                                               |         yes         | outputs `build/**`, `out/**`, `page/**`, `dist/**` are restored on a cache hit                                                                                                                                   |
| `dev`                              | `^build`                                               |         no          | persistent (the Vite dev server); the root `npm run dev` filters it to `@agoldenhub/app-store-svelte-app`                                                                                                        |
| `dist`                             | `build`                                                |         no          | the same workspace's `build` first; passes `CSC_*` (electron-builder code signing) through. The root `dist` / `dist:linux` filter it to `@agoldenhub/app-store-windows` / `@agoldenhub/app-store-linux-appimage` |
| `start`                            | `build`                                                |         no          | persistent (`electron .`); the root `npm start` (`agoldenhub-start app-store`, a bin of [@agoldenhub/desktop](../packages/desktop/README.md#commands)) filters it to this system's desktop app                   |
| `apk`                              | `^build`                                               |         no          | `GITHUB_RUN_NUMBER` and `UPDATE_TOKEN` are hashed inputs; `JAVA_HOME`, `ANDROID_*`, `GRADLE_*`, `KS_*` are passed through                                                                                        |
| `test`, `typecheck`, `lint`        | `^build`                                               |         yes         | no outputs (only logs are cached); `^build` so imports of `@agoldenhub/types` resolve to a built `dist/`                                                                                                         |
| `sync`                             | none                                                   |         no          | `@agoldenhub/app-store-svelte-app` only: `svelte-kit sync`, which generates the `$app/tsconfig` its tsconfig extends                                                                                             |
| `//#vitest:run`, `//#vitest:watch` | `types#build`, `desktop-kit#build`, each page's `sync` | run: yes, watch: no | root tasks behind `npm run test` / `test:watch`: [Vitest projects](#vitest-projects)                                                                                                                             |

A workspace without a script for a task is skipped for it (for example `svelte-components` has no `build`, `android` only has `apk`).

`npm run dist` therefore runs: `types#build` → `ui#build` → `desktop-kit#build` → `desktop#build` (tsc + copy-page) → `windows#build` (tsc) → `windows#dist`. What happens inside the desktop steps: [packaging.md](../packages/desktop/docs/packaging.md).

## Vitest projects

Two ways to run the tests, following Turborepo's [hybrid approach](https://turborepo.dev/docs/guides/tools/vitest#hybrid-approach):

- `npm run test` (once) and `npm run test:watch` (watch mode): one Vitest process at the root runs every workspace's tests as a [Vitest project](https://vitest.dev/guide/projects), with one report. [vitest.config.mjs](../vitest.config.mjs) lists each workspace's own `vitest.config.ts`, so a workspace's settings stay in its own config. Each project is named after its package: `npm run test -- -- --project @agoldenhub/desktop` (or `npx vitest run --project …` once `types` is built).
- `npm run test:workspaces` (`turbo run test`): turbo runs each workspace's own `test` script. It is cached per workspace, so a change only re-runs the workspaces it touches. CI uses this.

The root scripts go through turbo root tasks (`//#vitest:run`, `//#vitest:watch`) so `@agoldenhub/types` and `@agoldenhub/desktop-kit` are built (other packages' tests import their `out/`) and `svelte-kit sync` has run first. A root task's inputs are the whole repository, so `//#vitest:run` misses the cache on any change. A new workspace with a `vitest.config.ts` under `apps/*/*` or `packages/*` is picked up without changing the root config.

## Pre-commit hook

[.githooks/pre-commit](../.githooks/pre-commit) runs before every commit:

1. Prettier on the staged files. A file staged whole is formatted and staged again, so the commit holds the formatted text. A file only partly staged is checked, not written (staging it again would add the hunks left out on purpose): if it isn't formatted, the commit stops; run `npm run format` and stage it again. Files Prettier doesn't know are skipped.
2. `tsc -p tsconfig.json` for the root `*.mjs` files.
3. `npm run test` (`turbo run vitest:run`): every workspace's tests in one Vitest run, after `@agoldenhub/types` is built and every page's `svelte-kit sync` has run (a plain `npx vitest run` fails after an `npm install` until the pages are synced: `$app/tsconfig` not found).

Lint and typecheck of the workspaces are left to CI and to `npm run lint` / `npm run typecheck` before you push.

`npm install` turns it on: the root `prepare` script sets `git config core.hooksPath .githooks` (shared by all worktrees of the clone). `git commit --no-verify` skips it once. CI runs the same checks over the whole repo ([packaging.md → CI](../packages/desktop/docs/packaging.md#ci)).

## Environment variables

Turbo 2 runs tasks in strict environment mode: a task sees only the variables listed for it in `turbo.json` (`env` changes the cache hash, `passThroughEnv` doesn't) plus a few system ones. A task that needs a new variable must have it added there, or it silently gets nothing. `globalPassThroughEnv` holds `WINDIR` (where `helper/build.cjs` finds the C# compiler) for every task.

Lint enforces this: `turbo/no-undeclared-env-vars` ([eslint-config](../packages/eslint-config/README.md)) fails on any `process.env.X` not declared in `turbo.json`. `packages/desktop` turns it off for `src/` and `tests/`: the main process reads the user's machine env at run time, which is no task input.

## Caching

The cache is local (`.turbo/` in each workspace and the root, git-ignored). A task re-runs when its workspace's files, its dependencies' outputs, or its hashed `env` change. If a build output looks stale, `npx turbo run build --force` ignores the cache.

The root `npm run typecheck` also runs `tsc -p tsconfig.json` at the root, outside turbo, for the root `*.mjs` files and `apps/app-store/svelte-app/vite.config.mjs`.

## Adding a workspace

A new app (windows, linux-appimage and android shells) comes from `turbo gen app`: [CLAUDE.md → Starting a new app](../CLAUDE.md#starting-a-new-app). By hand:

1. A folder under `apps/` (something that runs or ships) or `packages/` (something other workspaces import), with a `package.json` whose scripts use the task names above.
2. `devDependencies` on `@agoldenhub/tsconfig` and `@agoldenhub/eslint-config`; a `tsconfig.json` extending a preset; an `eslint.config.js` built from the shared config.
3. Tests in `tests/` with a `vitest.config.ts`.
4. A `README.md` (and `docs/` for topics), linked from the index in [CLAUDE.md](../CLAUDE.md), and a row in the table above.
5. If it adds a task name or needs environment variables, add them to [turbo.json](../turbo.json) and this file.
