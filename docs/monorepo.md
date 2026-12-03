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
| `@agoldenhub/electron`                    | [packages/electron](../packages/electron/README.md)                               | types                                                                                    | `out/` (`build`)                                        |
| `@agoldenhub/page-parts`                  | [packages/page-parts](../packages/page-parts/README.md)                           | types, page, svelte-components                                                           | none (source, compiled by each page)                    |
| `@agoldenhub/desktop`                     | [packages/desktop](../packages/desktop/README.md)                                 | desktop-kit, types; ui (devDependency, for its build and the contract types)             | `out/`, `page/` (`build`)                               |
| `@agoldenhub/app-store-windows`           | [apps/app-store/windows](../apps/app-store/windows/README.md)                     | desktop                                                                                  | `out/` (`build`); `dist/aGoldenHub.exe` (`dist`)        |
| `@agoldenhub/app-store-linux-appimage`    | [apps/app-store/linux-appimage](../apps/app-store/linux-appimage/README.md)       | desktop                                                                                  | `out/` (`build`); `dist/aGoldenHub.AppImage` (`dist`)   |
| `@agoldenhub/app-store-android`           | [apps/app-store/android](../apps/app-store/android/README.md)                     | ui (devDependency, for its build)                                                        | the APK (`apk`)                                         |
| `@agoldenhub/golden-timer-svelte-app`     | [apps/golden-timer/svelte-app](../apps/golden-timer/svelte-app/README.md)         | types, svelte-components, page, page-parts                                               | `build/` (`build`)                                      |
| `@agoldenhub/golden-timer-desktop`        | [apps/golden-timer/desktop](../apps/golden-timer/desktop/README.md)               | types, electron                                                                          | `out/` (`build`)                                        |
| `@agoldenhub/golden-timer-windows`        | [apps/golden-timer/windows](../apps/golden-timer/windows/README.md)               | golden-timer-desktop; golden-timer-svelte-app, desktop (devDependencies)                 | `out/` (`build`); `dist/aGoldenTimer.exe` (`dist`)      |
| `@agoldenhub/golden-timer-linux-appimage` | [apps/golden-timer/linux-appimage](../apps/golden-timer/linux-appimage/README.md) | golden-timer-desktop; golden-timer-svelte-app, desktop (devDependencies)                 | `out/` (`build`); `dist/aGoldenTimer.AppImage` (`dist`) |
| `@agoldenhub/golden-timer-android`        | [apps/golden-timer/android](../apps/golden-timer/android/README.md)               | golden-timer-svelte-app (devDependency, for its build)                                   | the APK (`apk`)                                         |
| `@agoldenhub/golden-noise-svelte-app`     | [apps/golden-noise/svelte-app](../apps/golden-noise/svelte-app/README.md)         | types, svelte-components, page; app-store-svelte-app (devDependency: its `catalog.json`) | `build/` (`build`, with `lamejs.js`)                    |
| `@agoldenhub/golden-noise-desktop`        | [apps/golden-noise/desktop](../apps/golden-noise/desktop/README.md)               | desktop-kit, types                                                                       | `out/` (`build`)                                        |
| `@agoldenhub/golden-noise-windows`        | [apps/golden-noise/windows](../apps/golden-noise/windows/README.md)               | golden-noise-desktop; golden-noise-svelte-app, desktop (devDependencies)                 | `out/` (`build`); `dist/aGoldenNoise.exe` (`dist`)      |
| `@agoldenhub/golden-noise-linux-appimage` | [apps/golden-noise/linux-appimage](../apps/golden-noise/linux-appimage/README.md) | golden-noise-desktop; golden-noise-svelte-app, desktop (devDependencies)                 | `out/` (`build`); `dist/aGoldenNoise.AppImage` (`dist`) |
| `@agoldenhub/golden-noise-android`        | [apps/golden-noise/android](../apps/golden-noise/android/README.md)               | golden-noise-svelte-app (devDependency, for its build)                                   | the APK (`apk`)                                         |

A `devDependency` on a workspace exists only to order the builds: `^build` means "the `build` task of every workspace I depend on", so the desktop and Android apps get the ui built first.

## Dependency versions

Every third-party version is declared once, in the root [package.json](../package.json): its `devDependencies` hold the version, and its `overrides` (`"electron-builder": "$electron-builder"`) force that version on every workspace. A workspace lists the package it uses with `"*"`, in `dependencies`, `devDependencies` or `peerDependencies`, exactly as it lists `@agoldenhub/*` workspaces. npm hoists each package to the root `node_modules`, so there is one copy, and turbo still hashes each workspace's resolved versions from the lockfile.

- Bump a version: edit it in the root `package.json`, then `npm install`.
- Dependabot ([.github/dependabot.yml](../.github/dependabot.yml)) opens the bumps as pull requests to `main` after a 7-day cooldown. Weekly: npm (the root `package.json`; minor and patch updates in one pull request, each major alone, WebdriverIO and Vitest each as one group) and GitHub Actions (all in one pull request; it keeps the pinned SHA and its `# vX.Y.Z` comment in step). Monthly: the Android Gradle Plugin and `nix/android/flake.lock`. A major that CI rejects (TypeScript 7 until typescript-eslint, svelte-check and SvelteKit accept it) stays open until it passes; close it with `@dependabot ignore this major version` to stop it.
- Use a new package in a workspace: add it with its version to the root `devDependencies` and `overrides`, and with `"*"` to the workspace.
- `@vitest/coverage-v8`: exact (`5.1.2`), because it requires the same `vitest` version (an exact peer dependency). Bump the two together.
- Electron: the version is exact (`45.5.0`). an app's `package.json` says `"*"`, which electron-builder rejects as a range, so the shared builder config ([electron-builder.base.cjs](../packages/desktop/electron-builder.base.cjs)) passes the installed `electron`'s version as `electronVersion`.
- Install scripts: npm 12 blocks every dependency's install script unless the root `allowScripts` lists it. `esbuild@0.28.2` is approved (pinned: re-approve after a bump with `npm install-scripts approve esbuild`); `electron-winstaller` is denied (Squirrel installer, unused: we ship a portable `.exe` and an AppImage); `geckodriver` and `edgedriver` are denied (driver downloads at install time: WebdriverIO fetches the drivers it needs when the [end-to-end tests](../apps/app-store/svelte-app/README.md#end-to-end-tests) run). When `npm install` warns about blocked scripts, review with `npm install-scripts ls`, then `approve` or `deny`. The root [.npmrc](../.npmrc) sets `fund=false` and `audit=false` to keep install output short; run `npm audit` yourself.

## Tasks

| Task                               | `dependsOn`                                                              |       Cached        | Notes                                                                                                                                                                                                                                             |
| ---------------------------------- | ------------------------------------------------------------------------ | :-----------------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `build`                            | `^build`                                                                 |         yes         | outputs `build/**`, `out/**`, `page/**`, `dist/**` are restored on a cache hit                                                                                                                                                                    |
| `dev`                              | `^build`                                                                 |         no          | persistent (the Vite dev server); the root `npm run dev` filters it to `@agoldenhub/app-store-svelte-app`                                                                                                                                         |
| `dist`                             | `build`                                                                  |         no          | the same workspace's `build` first; passes `CSC_*` (electron-builder code signing) through. The root `dist` / `dist:linux` filter it to `@agoldenhub/app-store-windows` / `@agoldenhub/app-store-linux-appimage`                                  |
| `start`                            | `build`                                                                  |         no          | persistent (`electron .`); the root `npm start` (`agoldenhub-start app-store`, a bin of [@agoldenhub/desktop](../packages/desktop/README.md#commands)) filters it to this system's desktop app                                                    |
| `apk`                              | `^build`                                                                 |         no          | `GITHUB_RUN_NUMBER` and `UPDATE_TOKEN` are hashed inputs; `JAVA_HOME`, `ANDROID_*`, `GRADLE_*`, `KS_*` are passed through                                                                                                                         |
| `test`, `typecheck`, `lint`        | `^build`                                                                 |         yes         | no outputs (only logs are cached); `^build` so imports of `@agoldenhub/types` resolve to a built `dist/`                                                                                                                                          |
| `e2e`                              | `build`                                                                  |         no          | `@agoldenhub/app-store-svelte-app` only: WebdriverIO against the built page in real browsers; `E2E_BROWSERS` is a hashed input. Root `npm run e2e`: [end-to-end tests](../apps/app-store/svelte-app/README.md#end-to-end-tests)                   |
| `deps`                             | none                                                                     |         no          | non-npm dependencies a workspace needs before its build (npm ones come from the root `npm install`): `android` fetches Gradle plugins and resolves its dependency graph. Passes `JAVA_HOME`, `ANDROID_*`, `GRADLE_*` through. Root `npm run deps` |
| `sync`                             | none                                                                     |         no          | each page (`apps/*/svelte-app`): `svelte-kit sync`, which generates the `$app/tsconfig` its tsconfig extends                                                                                                                                      |
| `//#vitest:run`, `//#vitest:watch` | `types#build`, `desktop-kit#build`, `electron#build`, each page's `sync` | run: yes, watch: no | root tasks behind `npm run test` / `test:watch`: [Vitest projects](#vitest-projects)                                                                                                                                                              |
| `//#vitest:coverage`               | `types#build`, `desktop-kit#build`, `electron#build`, each page's `sync` |         yes         | root task behind `npm run coverage`; output `coverage/**` is restored on a cache hit: [Coverage](#coverage)                                                                                                                                       |
| `//#vitest:bench`                  | `types#build`, `desktop-kit#build`, `electron#build`, each page's `sync` |         no          | root task behind `npm run bench`: timings depend on the machine and the moment, so a replayed log would be meaningless: [Benchmarks](#benchmarks)                                                                                                 |

A workspace without a script for a task is skipped for it (for example `svelte-components` has no `build`, `android` only has `apk` and `deps`).

`npm run dist` therefore runs: `types#build` → `ui#build` → `desktop-kit#build` → `desktop#build` (tsc + copy-page) → `windows#build` (tsc) → `windows#dist`. What happens inside the desktop steps: [packaging.md](../packages/desktop/docs/packaging.md).

## Vitest projects

Two ways to run the tests, following Turborepo's [hybrid approach](https://turborepo.dev/docs/guides/tools/vitest#hybrid-approach):

- `npm run test` (once) and `npm run test:watch` (watch mode): one Vitest process at the root runs every workspace's tests as a [Vitest project](https://vitest.dev/guide/projects), with one report. [vitest.config.mjs](../vitest.config.mjs) lists each workspace's own `vitest.config.ts`, so a workspace's settings stay in its own config. Projects loaded from a config file inherit nothing from the root config: a per-test option there (`pool`, `environment`, …) has no effect, so put it in each workspace's config. Each project is named after its package: `npm run test -- -- --project @agoldenhub/desktop` (or `npx vitest run --project …` once `types` is built).
- `npm run test:workspaces` (`turbo run test`): turbo runs each workspace's own `test` script. It is cached per workspace, so a change only re-runs the workspaces it touches. CI and the pre-commit hook use this.

The root scripts go through turbo root tasks (`//#vitest:run`, `//#vitest:watch`) so `@agoldenhub/types`, `@agoldenhub/desktop-kit` and `@agoldenhub/electron` are built (other packages' tests import their `out/`) and `svelte-kit sync` has run first. A root task's inputs are the whole repository, so `//#vitest:run` misses the cache on any change. A new workspace with a `vitest.config.ts` under `apps/*/*` or `packages/*` is picked up without changing the root config.

## Vitest defaults

Every workspace's `vitest.config.ts` sets the same four options (projects loaded from a file inherit nothing from the root config, so each one repeats them):

- `fsModuleCache: true`: transformed modules (Svelte components, TypeScript) are kept on disk in `node_modules/.vitest-cache` and reused by the next run and by other processes, so a warm run skips almost all transform work. `npx vitest --clearCache` empties it.
- `restoreMocks: true`: every `vi.spyOn` spy is restored before each test, so a spy can't leak into the next test. (Vitest 5 already clears mock call history before each test: `clearMocks` defaults to `true`.)
- `unstubGlobals: true`, `unstubEnvs: true`: globals and env vars set with `vi.stubGlobal` / `vi.stubEnv` are put back before each test.

A test that wants a spy or stub to last across tests creates it in `beforeEach`.

## Coverage

`npm run coverage` (`turbo run vitest:coverage`, the root script `vitest run --coverage`) runs the same single Vitest process as `npm run test` with V8 coverage ([@vitest/coverage-v8](https://vitest.dev/guide/coverage)) and writes the report to the root `coverage/` (git- and Prettier-ignored):

- `coverage/index.html`: the browsable report, per folder and file, with uncovered lines marked.
- `coverage/coverage-summary.json`: statements, branches, functions and lines per file and in total, for scripts and CI.
- the terminal prints the totals (`text-summary`).

The settings are in the root [vitest.config.mjs](../vitest.config.mjs), not in the workspaces' `vitest.config.ts`: with Vitest projects only the root config's `coverage` options apply. It counts every `.ts` and `.svelte` file under `packages/*/src/` and `apps/*/*/src/` (without `*.d.ts`), so a file no test imports shows at 0%. The root config has the Svelte plugin only so that `.svelte` files no test imports (such as `+error.svelte`) are compiled and counted; without it coverage can't parse them and drops them from the report. Barrels and type-only files have no statements and don't change the numbers. The report is written even when a test fails; the run still fails.

`coverage.thresholds` in the root config fails the run when coverage drops below about a point under the measured baseline (statements 86, branches 77, functions 87, lines 87; measured 87.4 / 78.2 / 88.8 / 88.0). Raise them when coverage grows, never lower them to make a run pass.

## Benchmarks

`npm run bench` (`turbo run vitest:bench`, the root script `vitest bench --run --reporter=verbose`) runs every workspace's benchmarks in the same single Vitest process as `npm run test`, through the same [Vitest projects](#vitest-projects). Never cached. It prints one table per benchmark: operations per second (`hz`), min/max/mean and percentiles in milliseconds, relative margin of error (`rme`) and sample count.

- **Where**: `tests/**/*.bench.ts` next to the tests, mirroring the source path (`packages/types/src/versions.ts` → `packages/types/tests/versions.bench.ts`). Each workspace's `vitest.config.ts` sets `benchmark.include` to that glob. `npm run test` never runs them (`benchmark.enabled` is off), and `test.include` only matches `*.test.ts`.
- **Writing one** (Vitest 5): `bench` is a fixture of the test context, not an import. Register with `bench(name, fn)` and run with `.run()`; `bench.compare(bench('a', fa), bench('b', fb))` runs alternatives interleaved, prints a comparison table, and allows `expect(r.get('a')).toBeFasterThan(r.get('b'), { delta: 0.1 })`. See [Vitest benchmarking](https://vitest.dev/guide/benchmarking).

  ```ts
  import { expect, test } from 'vitest';
  import { tidyVersion } from '../src/versions.js';

  const tidy = tidyVersion; // a local copy: see "module-runner overhead" below

  test('tidyVersion', async ({ bench }) => {
  	let out = '';
  	await bench('tidy', () => {
  		out = tidy('v1.2.0');
  	}).run();
  	expect(out).toBe('1.2');
  });
  ```

- **Keep the result**: assign what the benchmarked code returns to a variable the test reads afterwards, or the engine may drop the call as dead code. Avoid absolute thresholds (`hz > N`): they fail on slower machines. Compare alternatives with `bench.compare` and a `delta` instead.
- **Module-runner overhead**: under Vite's module runner every imported binding is a getter, which slows each call. Copy the function into a local `const` in the bench file. For calls made inside the code under test, Vitest warns `accessed module export getters too many times`. `packages/desktop` therefore loads the built `@agoldenhub/types` through Node (`server.deps.external` in its `vitest.config.ts`; no desktop test mocks it).
- **Narrowing**: in bench mode a project is named `<package> (bench)`, so filter with a wildcard: `npm run bench -- -- --project '@agoldenhub/desktop*'`. `-t <name>` filters by test name, a path fragment by file.
- **Saving numbers**: `npm run bench -- -- --reporter=json --outputFile=bench.json` writes the results for comparing runs: each test in `testResults[].assertionResults[]` carries a `benchmarks` field (latency and throughput statistics per benchmark). To keep a baseline in the repo, pass `{ writeResult: './benchmarks/<name>.json' }` to `bench(...)` and compare later runs against it with `bench.from('baseline', './benchmarks/<name>.json')` inside `bench.compare`.

## CI reporter

On GitHub Actions Vitest turns on its [`github-actions` reporter](https://vitest.dev/guide/reporters#github-actions-reporter) by itself (`GITHUB_ACTIONS=true`): failures show as annotations on the diff, and a "Vitest Test Report" job summary lists file and test counts and flaky (retried) tests. Nothing to configure, as long as no workspace sets `test.reporters` (that replaces the defaults; spread `configDefaults.reporters` to keep them). Turbo's strict env mode would hide the variables from the test tasks, so `GITHUB_ACTIONS`, `GITHUB_STEP_SUMMARY`, `GITHUB_REPOSITORY`, `GITHUB_SHA` and `GITHUB_WORKSPACE` are in `globalPassThroughEnv` ([Environment variables](#environment-variables)). A cache hit replays the log but writes no new annotations or summary.

## README badges

The badge row at the top of [README.md](../README.md):

| Badge      | Shows                                                                               | Made by                                                            |
| ---------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Tests      | passed / total tests and the pass rate (todo and skipped tests count in the total)  | [badges.yml](../.github/workflows/badges.yml)                      |
| Coverage   | line coverage from [Coverage](#coverage) (`total.lines.pct`)                        | [badges.yml](../.github/workflows/badges.yml)                      |
| Benchmarks | passed / total [benchmarks](#benchmarks); links to `benchmarks.md` (ops/s per task) | [badges.yml](../.github/workflows/badges.yml)                      |
| CodeQL     | the latest run's status; findings are in the repo's Security tab                    | [codeql.yml](../.github/workflows/codeql.yml) (GitHub's own badge) |

- **badges.yml** runs on every push to `main` (and by hand): one `vitest run --coverage` with the JSON reporter (`coverage/tests.json`) and one `vitest bench --run` (`bench/bench.json`), then [.github/scripts/badges.mjs](../.github/scripts/badges.mjs) turns the reports into [shields.io endpoint](https://shields.io/badges/endpoint-badge) files (`tests.json`, `coverage.json`, `benchmarks.json`) and `benchmarks.md`, and force-pushes them as the single commit of the `badges` branch. The README reads them from `raw.githubusercontent.com/<repo>/badges/`. A failing test or benchmark still updates the badges (red), then fails the job.
- **codeql.yml** scans `actions`, `csharp` (the Windows helper), `java-kotlin` (Android) and `javascript-typescript` without building (`build-mode: none`), skipping the generator's templates. It runs on pushes and pull requests to `main` and weekly. It needs the repo's CodeQL _default setup_ left off (Settings → Code security), or uploads are refused.
- Colors: tests green only at 0 failures (bright green at 100%); coverage bright green from 90%, down to red under 50%. Change them in `badges.mjs`.
- A fork shows the upstream's badges until its README URLs point at itself (`viilima/agoldenhub-public` in the four badge lines).

## Test parallelism

Vitest already runs test files in parallel (one worker per CPU core: the default `forks` pool, `threads` in the page's project, see its `vitest.config.ts`) and that is [the biggest speed factor](https://vitest.dev/guide/parallelism); keep it. Nothing here needs more: `test.concurrent` only helps tests that wait on I/O, timers or the network, and these are synchronous, and no test shares an external resource that would need `fileParallelism: false`. Per-file isolation costs the most (~350 ms worker start per file); `isolate: false` would save about a second but lets module state leak between files, so it stays off.

## Pre-commit hook

Three hooks in [.config/git-hooks/](../.config/git-hooks/) keep a commit from ever failing CI's `npm run check-format`:

- **pre-commit**:
  1. `node .config/git-hooks/format.mjs staged`: Prettier formats the staged content of each staged file (read from the index, so only what is committed) and restages it. The working-tree copy is formatted too; unstaged hunks of a partly staged file stay unstaged. Files Prettier skips in `prettier .` (`.gitignore`, `.prettierignore`, no parser) are left alone. A file Prettier can't parse stops the commit.
  2. `tsc -p tsconfig.json` for the root `*.mjs` files, `.github/*.mjs`, `.config/git-hooks/*.mjs` and each page's `vite.config.mjs`.
  3. `turbo run lint typecheck test --affected`: lint, typecheck and tests of the workspaces changed since `main` (each workspace's own `test` script, cached per workspace), after their dependencies are built; failing tasks' logs only.
- **pre-merge-commit**: runs pre-commit, which a merge without conflicts would skip.
- **pre-push**: `node .config/git-hooks/format.mjs pushed` checks, at each pushed tip, every file the commits not yet on the remote touched (all files on a first push to a remote with nothing yet) and refuses the push if one is unformatted. It catches what pre-commit never saw: `--no-verify` commits, rebases, cherry-picks.

`git commit <paths>` (commit only those paths) commits the formatted files but leaves the unformatted text in the index; `git add` them to tidy up.

`npm install` turns them on: the root `prepare` script sets `git config core.hooksPath .config/git-hooks` (shared by all worktrees of the clone). Each worktree needs its own `npm install`: the hooks load Prettier from its `node_modules`. `git commit --no-verify` / `git push --no-verify` skips them once. CI runs the same checks over the whole repo ([packaging.md → CI](../packages/desktop/docs/packaging.md#ci)).

## Environment variables

Turbo 2 runs tasks in strict environment mode: a task sees only the variables listed for it in `turbo.json` (`env` changes the cache hash, `passThroughEnv` doesn't) plus a few system ones. A task that needs a new variable must have it added there, or it silently gets nothing. `globalPassThroughEnv` holds `WINDIR` (where `helper/build.cjs` finds the C# compiler) and the `GITHUB_*` variables Vitest's GitHub Actions reporter reads ([CI reporter](#ci-reporter)) for every task.

Lint enforces this: `turbo/no-undeclared-env-vars` ([eslint-config](../packages/eslint-config/README.md)) fails on any `process.env.X` not declared in `turbo.json`. `packages/desktop` turns it off for `src/` and `tests/`: the main process reads the user's machine env at run time, which is no task input.

## Caching

The cache is local (`.turbo/` in each workspace and the root, git-ignored). A task re-runs when its workspace's files, its dependencies' outputs, or its hashed `env` change. If a build output looks stale, `npx turbo run build --force` ignores the cache.

On GitHub Actions every job that runs turbo (`ci.yml`'s `check`, `build.yml`'s `build` and `linux`) shares [Vercel's Turborepo remote cache](https://turborepo.dev/docs/core-concepts/remote-caching), set up as in [Turborepo's guide (OpenID Connect)](https://turborepo.dev/docs/guides/ci-vendors/github-actions#using-openid-connect-recommended): before any turbo step, [`vercel/setup-turborepo-remote-cache-action`](https://github.com/vercel/setup-turborepo-remote-cache-action) exchanges the job's GitHub OIDC token (`permissions: id-token: write`) for a short-lived Turborepo token and sets `TURBO_TOKEN` and `TURBO_TEAM` for the later steps; the token is revoked when the job ends. A cached task (`build`, `lint`, `typecheck`, `test`) is then restored from any earlier run, on any branch or runner OS, instead of re-run. No stored secret. `dist` and `apk` are `cache: false`, so release files are always built fresh. Fork pull requests get no OIDC token: `ci.yml` skips the step there and turbo runs uncached.

Setup, once: on the Vercel team, create an OIDC policy that trusts this GitHub repository ([Vercel: OIDC for external CI/CD](https://vercel.com/docs/oidc)); in the GitHub repository settings, add the Actions variable `TURBO_TEAM` (the team's slug or ID). Without them the step fails.

The root `npm run typecheck` also runs `tsc -p tsconfig.json` at the root, outside turbo, for the root `*.mjs` files, the hook script `.config/git-hooks/format.mjs` and `apps/app-store/svelte-app/vite.config.mjs`.

## Adding a workspace

A new app (windows, linux-appimage and android shells) comes from `turbo gen app`: [CLAUDE.md → Starting a new app](../CLAUDE.md#starting-a-new-app). By hand:

1. A folder under `apps/` (something that runs or ships) or `packages/` (something other workspaces import), with a `package.json` whose scripts use the task names above.
2. `devDependencies` on `@agoldenhub/tsconfig` and `@agoldenhub/eslint-config`; a `tsconfig.json` extending a preset; an `eslint.config.js` built from the shared config. Third-party packages with `"*"` ([Dependency versions](#dependency-versions)).
3. Tests in `tests/` with a `vitest.config.ts`.
4. A `README.md` (and `docs/` for topics), linked from the index in [CLAUDE.md](../CLAUDE.md), and a row in the table above.
5. If it adds a task name or needs environment variables, add them to [turbo.json](../turbo.json) and this file.
