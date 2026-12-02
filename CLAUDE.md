# aGoldenHub monorepo

aGoldenHub lists every aGolden app with its installed and newest version, and installs, updates, opens and uninstalls them. One SvelteKit page ([apps/app-store/svelte-app](apps/app-store/svelte-app/README.md)) runs inside two hosts: an Electron app for Windows and Linux (code in [packages/desktop](packages/desktop/README.md), packaged by [apps/app-store/windows](apps/app-store/windows/README.md) and [apps/app-store/linux-appimage](apps/app-store/linux-appimage/README.md)) and an Android WebView app ([apps/app-store/android](apps/app-store/android/README.md)). npm workspaces + Turborepo.

## Documentation rule

**When you change code, update the one doc that owns that topic in the same change.** Each topic is documented in exactly one file (the index below says which); every other file links to it instead of repeating it. When you add a topic, give it a home (the workspace's `README.md` or a file in its `docs/`) and add a line for it to this index. Never copy a topic's content into a second file; link to it.

## Doc index

Root

- [README.md](README.md): the user-facing product readme (features, downloads, privacy). Not developer docs.
- [CHANGELOG.md](CHANGELOG.md): user-facing history, newest first.
- [.github/RELEASE-NOTES.md](.github/RELEASE-NOTES.md): the text at the top of the next GitHub release.
- [docs/monorepo.md](docs/monorepo.md): workspace dependencies, dependency versions (declared once, in the root `package.json`), install-script approvals (`allowScripts`, `.npmrc`), turbo tasks, Vitest projects, test coverage, benchmarks, the GitHub Actions test reporter, the README badges (tests, coverage, benchmarks, CodeQL), test parallelism, caching, env vars, the pre-commit hook, adding a workspace.
- [.github/SECURITY.md](.github/SECURITY.md): how to report a vulnerability.

apps/app-store/svelte-app (`@agoldenhub/app-store-svelte-app`): the page

- [apps/app-store/svelte-app/README.md](apps/app-store/svelte-app/README.md): what the page is, build settings, commands, folder layout, import conventions.
- [apps/app-store/svelte-app/docs/state.md](apps/app-store/svelte-app/docs/state.md): the runes state modules, who writes them, `localStorage` keys.
- [apps/app-store/svelte-app/docs/contract.md](apps/app-store/svelte-app/docs/contract.md): the `status` answer both hosts send (`HubInfo`, `AppEntry`, `updatable`), how desktop imports its types, how to change it.
- [apps/app-store/svelte-app/docs/catalog.md](apps/app-store/svelte-app/docs/catalog.md): `catalog.json` and `admin-can.json`, who reads them, adding an app.
- [apps/app-store/svelte-app/docs/errors-and-csp.md](apps/app-store/svelte-app/docs/errors-and-csp.md): where page errors go (`<svelte:boundary>`, `hooks.client.ts`, the `log` call) and the Content Security Policy in `vite.config.mjs`.
- [apps/app-store/svelte-app/docs/host-bridge.md](apps/app-store/svelte-app/docs/host-bridge.md): every name between page and host: `HUBW`, `trayOpt`, `HUBA`, `AGDanger`, `agAndroid`, the call table, the `window.*` functions hosts call.

apps/app-store: aGoldenHub, its page and three platforms (a folder, not a workspace)

- [apps/app-store/README.md](apps/app-store/README.md): the four workspaces side by side.

apps/app-store/windows (`@agoldenhub/app-store-windows`) and apps/app-store/linux-appimage (`@agoldenhub/app-store-linux-appimage`): the desktop apps

- [apps/app-store/windows/README.md](apps/app-store/windows/README.md): the portable `.exe`: what is Windows-only here (helper, afterPack), commands.
- [apps/app-store/linux-appimage/README.md](apps/app-store/linux-appimage/README.md): the AppImage, commands.

apps/app-store/android (`@agoldenhub/app-store-android`)

- [apps/app-store/android/README.md](apps/app-store/android/README.md): what it is, build requirements, env vars, source files.
- [apps/app-store/android/docs/architecture.md](apps/app-store/android/docs/architecture.md): loading the page from assets, the Java bridges, reading `catalog.json`, `status`, stored preferences.
- [apps/app-store/android/docs/updates.md](apps/app-store/android/docs/updates.md): APK installs, root installs, background checks, auto-update, permissions.
- [docs/android-testing.md](docs/android-testing.md): the pinned Android toolchain (`nix/android`), `npm run apk` inside it, trying an app in an emulator.

apps/golden-timer: aGoldenTimer, its page and three platforms (the same layout as apps/app-store)

- [apps/golden-timer/README.md](apps/golden-timer/README.md): its workspaces side by side.
- [apps/golden-timer/svelte-app/README.md](apps/golden-timer/svelte-app/README.md): the timer's page (`@agoldenhub/golden-timer-svelte-app`).
- [apps/golden-timer/desktop/README.md](apps/golden-timer/desktop/README.md): aGoldenTimer's main process and preload (`@agoldenhub/golden-timer-desktop`): start-up, data on disk, bringing over data from versions before 1.4.
- [apps/golden-timer/windows/README.md](apps/golden-timer/windows/README.md) and [apps/golden-timer/linux-appimage/README.md](apps/golden-timer/linux-appimage/README.md): the desktop shells (`@agoldenhub/golden-timer-windows`, `@agoldenhub/golden-timer-linux-appimage`).
- [apps/golden-timer/android/README.md](apps/golden-timer/android/README.md): the Android app (`@agoldenhub/golden-timer-android`): what must stay the same for existing installs, build, source files.
- [apps/golden-timer/android/docs/architecture.md](apps/golden-timer/android/docs/architecture.md): loading the page, the bridges and every call, ringing while closed, stored preferences, notification channels, permissions.

apps/golden-noise: aGoldenNoise, its page, three platforms and the desktop main process (the same layout as apps/app-store)

- [apps/golden-noise/README.md](apps/golden-noise/README.md): the five workspaces side by side.
- [apps/golden-noise/svelte-app/README.md](apps/golden-noise/svelte-app/README.md): the noise page (`@agoldenhub/golden-noise-svelte-app`).
- [apps/golden-noise/svelte-app/docs/state.md](apps/golden-noise/svelte-app/docs/state.md): its state modules and `agn.s` field by field (the released app's saved data).
- [apps/golden-noise/svelte-app/docs/host-bridge.md](apps/golden-noise/svelte-app/docs/host-bridge.md): every call between the noise page and its hosts, and the `window.*` functions they call.
- [apps/golden-noise/desktop/README.md](apps/golden-noise/desktop/README.md): the noise app's main process both desktop shells run (`@agoldenhub/golden-noise-desktop`), commands.
- [apps/golden-noise/desktop/docs/architecture.md](apps/golden-noise/desktop/docs/architecture.md): its folders, start-up, every call and where it is handled, data on disk matching the released app.
- [apps/golden-noise/windows/README.md](apps/golden-noise/windows/README.md) and [apps/golden-noise/linux-appimage/README.md](apps/golden-noise/linux-appimage/README.md): the desktop shells (`@agoldenhub/golden-noise-windows`, `@agoldenhub/golden-noise-linux-appimage`).
- [apps/golden-noise/android/README.md](apps/golden-noise/android/README.md): the Android shell (`@agoldenhub/golden-noise-android`).

apps/golden-specs: aGoldenSpecs, its page and three platforms (the same layout as apps/app-store)

- [apps/golden-specs/README.md](apps/golden-specs/README.md): its workspaces side by side.
- [apps/golden-specs/svelte-app/README.md](apps/golden-specs/svelte-app/README.md): the specs page (`@agoldenhub/golden-specs-svelte-app`).
- [apps/golden-specs/svelte-app/docs/state.md](apps/golden-specs/svelte-app/docs/state.md): its state modules and the saved keys (`agoldenspecs:*`, `agc.key`), the released app's.
- [apps/golden-specs/svelte-app/docs/host-bridge.md](apps/golden-specs/svelte-app/docs/host-bridge.md): every call between the specs page and its hosts (the `scan` report, saving, the save folder, Claude, updates), and the `window.*` functions they call.
- [apps/golden-specs/desktop/README.md](apps/golden-specs/desktop/README.md): the specs app's main process both desktop shells run (`@agoldenhub/golden-specs-desktop`), commands, running the collector alone.
- [apps/golden-specs/desktop/docs/architecture.md](apps/golden-specs/desktop/docs/architecture.md): its folders, start-up, every call and where it is handled, the collector's rules, data on disk matching the released app (`savedir.json`, `vault.json`).
- [apps/golden-specs/windows/README.md](apps/golden-specs/windows/README.md) and [apps/golden-specs/linux-appimage/README.md](apps/golden-specs/linux-appimage/README.md): the desktop shells (`@agoldenhub/golden-specs-windows`, `@agoldenhub/golden-specs-linux-appimage`).
- [apps/golden-specs/android/README.md](apps/golden-specs/android/README.md): the Android app (`@agoldenhub/golden-specs-android`): what must stay the same for existing installs, build, source files.
- [apps/golden-specs/android/docs/architecture.md](apps/golden-specs/android/docs/architecture.md): loading the page, the bridges and every call, the collector and root readings, the save folder, stored preferences, permissions.

packages

- [packages/desktop/README.md](packages/desktop/README.md): the Electron main process both desktop apps run, commands, generated folders.
- [packages/desktop/docs/architecture.md](packages/desktop/docs/architecture.md): folders, layer rules, start-up, IPC and security, data on disk, the Windows helper protocol.
- [packages/desktop/docs/packaging.md](packages/desktop/docs/packaging.md): build → copy-page → electron-builder (shared base + per-app config), asar contents, native helper build, versions and release branches (`release/v<version>`), the CI release workflow.
- [packages/desktop-kit/README.md](packages/desktop-kit/README.md): what `@agoldenhub/desktop-kit` holds (the main-process code every aGolden desktop app shares), its exports, what belongs in it, commands.
- [packages/desktop-kit/docs/architecture.md](packages/desktop-kit/docs/architecture.md): its folders and layer rules, each module and what an app passes in.
- [packages/page/README.md](packages/page/README.md): what `@agoldenhub/page` holds (storage, host call transport, theme and text-size state, first paint) and what belongs in it.
- [packages/electron/README.md](packages/electron/README.md): what `@agoldenhub/electron` holds (the main-process code every desktop app shares: trust checks, file helpers, one copy, the app's own file, window hardening, the data folder, serving the page), what belongs in it.
- [packages/page-parts/README.md](packages/page-parts/README.md): what `@agoldenhub/page-parts` holds (screen parts every page shows that talk to the host: the danger zone, the tray switches, the start setup), what belongs in it.
- [packages/android-kit/README.md](packages/android-kit/README.md): what `@agoldenhub/android-kit` holds (the Java classes the aGolden Android apps share, a Gradle library each app includes as `:kit`), what an app passes in, what belongs in it.
- [packages/types/README.md](packages/types/README.md): what `@agoldenhub/types` exports, the "nothing app-specific" rule, runtime rules, commands.
- [packages/svelte-components/README.md](packages/svelte-components/README.md): using the component library, what belongs in it, commands.
- [packages/svelte-components/docs/components.md](packages/svelte-components/docs/components.md): each component's props and snippets, the theme CSS variables.
- [packages/tsconfig/README.md](packages/tsconfig/README.md): the TypeScript presets and which tsconfig extends which.
- [packages/eslint-config/README.md](packages/eslint-config/README.md): the shared lint rules and how a workspace config uses them.

## Using the monorepo

Install once at the root with npm (the `packageManager` field pins its version): `npm install`. It installs every workspace and links them to each other.

| Root command              | What                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run build`           | build every workspace in dependency order (cached)                                                                                                                       |
| `npm run dev`             | Vite dev server for the page (no host: host calls fail in a plain browser)                                                                                               |
| `npm start`               | build the desktop app for this system (windows / linux-appimage) and its dependencies, run it                                                                            |
| `npm run dist`            | Windows portable `.exe` in `apps/app-store/windows/dist/` (`dist:linux`: AppImage in `apps/app-store/linux-appimage/dist/`)                                              |
| `npm run apk`             | Android APK, in the pinned toolchain (`nix/android`) when JDK 17 + SDK aren't set up; release with the signing env, else a debug APK                                     |
| `npm run deps`            | non-npm dependencies in every workspace that has a `deps` script (Android: Gradle); npm ones come from `npm install`                                                     |
| `npm run test`            | every workspace's tests in one Vitest run (Vitest projects; `test:watch` to watch): [monorepo.md](docs/monorepo.md#vitest-projects)                                      |
| `npm run test:workspaces` | Vitest in every workspace, one turbo task each (cached; what CI runs)                                                                                                    |
| `npm run e2e`             | end-to-end tests: the built page in Chrome and Firefox through WebdriverIO, with a fake host ([svelte-app README](apps/app-store/svelte-app/README.md#end-to-end-tests)) |
| `npm run coverage`        | `npm run test` with V8 coverage; report in `coverage/` (`index.html`, `coverage-summary.json`): [monorepo.md](docs/monorepo.md#coverage)                                 |
| `npm run bench`           | every workspace's `tests/**/*.bench.ts` in one Vitest run (never cached): [monorepo.md](docs/monorepo.md#benchmarks)                                                     |
| `npm run typecheck`       | every workspace, plus the root `*.mjs` files                                                                                                                             |
| `npm run lint`            | ESLint in every workspace                                                                                                                                                |
| `npm run format`          | Prettier over the repo (tabs, single quotes, width 100: `"prettier"` in [package.json](package.json))                                                                    |
| `npm run check-format`    | Prettier in check mode: lists unformatted files, fails if any (CI runs it with `lint`, `typecheck`, `test:workspaces`)                                                   |

Before committing: `npm run format`, then `lint`, `typecheck`, `test`. The [pre-commit hook](docs/monorepo.md#pre-commit-hook) checks the same on staged and affected files.

Narrow a task to some workspaces with turbo's `--filter` (by package name); turbo still runs the `^build` of their dependencies first:

```sh
npx turbo run test --filter=@agoldenhub/desktop        # desktop tests only
npx turbo run typecheck --filter=@agoldenhub/app-store-svelte-app        # builds types first, then checks the page
npx turbo run lint --filter='./packages/*'             # by folder
npx turbo run build --filter=@agoldenhub/types...      # types and everything that depends on it
```

`npm run <script> -w <name>` runs one workspace's script directly, without turbo and without building its dependencies. Package names: `@agoldenhub/app-store-svelte-app`, `@agoldenhub/desktop`, `@agoldenhub/desktop-kit`, `@agoldenhub/app-store-windows`, `@agoldenhub/app-store-linux-appimage`, `@agoldenhub/app-store-android`, `@agoldenhub/golden-timer-svelte-app`, `@agoldenhub/golden-timer-windows`, `@agoldenhub/golden-timer-linux-appimage`, `@agoldenhub/golden-timer-android`, `@agoldenhub/golden-noise-svelte-app`, `@agoldenhub/golden-noise-desktop`, `@agoldenhub/golden-noise-windows`, `@agoldenhub/golden-noise-linux-appimage`, `@agoldenhub/golden-noise-android`, `@agoldenhub/types`, `@agoldenhub/svelte-components`, `@agoldenhub/page`, `@agoldenhub/golden-timer-desktop`, `@agoldenhub/electron`, `@agoldenhub/page-parts`, `@agoldenhub/golden-specs-svelte-app`, `@agoldenhub/golden-specs-desktop`, `@agoldenhub/golden-specs-windows`, `@agoldenhub/golden-specs-linux-appimage`, `@agoldenhub/golden-specs-android`, `@agoldenhub/android-kit`.

## Running turbo as an agent

- Run turbo through `npx turbo …` from the repo root, never `cd` into a workspace first: turbo resolves `--filter` and the task graph from the root.
- Narrow first: `--filter=<package>` for one workspace, `--affected` for everything changed since `main`. A full `npm run test` / `lint` rebuilds nothing that is cached, but its log is long.
- Keep output short: `--output-logs=errors-only` prints only failing tasks; `--log-order=grouped` stops parallel logs interleaving.
- `--ui=stream` is the default outside a TTY; never pass `--ui=tui` (needs a terminal). Persistent tasks (`dev`, `start`, `vitest:watch`) never exit: run them in the background or not at all.
- Look before running: `npx turbo ls` lists workspaces, `npx turbo ls <package>` shows its tasks and dependencies, `npx turbo run <task> --filter=<package> --dry=json` shows what would run and which cache hits.
- A cache hit replays the old log (`cache hit, replaying logs`). If a result looks stale, rerun with `--force`, then check `turbo.json` inputs/`env` ([monorepo.md](docs/monorepo.md#caching)).

## Starting a new app

`turbo gen app` ([turbo/generators/config.ts](turbo/generators/config.ts), templates in `turbo/generators/templates/app/`) scaffolds `apps/<name>/{svelte-app,windows,linux-appimage,android}`, the same four workspaces `apps/app-store` has: a SvelteKit page (static adapter, hash routing, one inlined `index.html`, the `#lib/*` alias, `@agoldenhub/types`, `@agoldenhub/svelte-components` and `@agoldenhub/page` with the theme, its first paint and the shared `page.css`, Vitest with one component test) and three minimal shells that show its build (the desktop ones copy it into `page/`, Android reads it as its assets). Its third-party dependencies are written `"*"`: the root `package.json` holds every version ([monorepo.md → Dependency versions](docs/monorepo.md#dependency-versions)), so they never drift.

```sh
npx turbo gen app                                     # interactive: asks name, then product title
npx turbo gen app --args golden-notes aGoldenNotes    # non-interactive (use this as an agent): answers in prompt order
npx turbo run build typecheck lint --filter='./apps/golden-notes/*'   # check the new workspaces
npx agoldenhub-start golden-notes                     # see the window (this system's shell: -windows or -linux-appimage)
```

- `name`: kebab-case folder and package name (`@agoldenhub/<name>-svelte-app`, `-windows`, `-linux-appimage`, `-android`); the Java package and app id use it without dashes (`com.agolden.goldennotes`). `title`: product name for window, `.exe` and AppImage (default: PascalCase of `name`).
- It refuses an existing `apps/<name>/`, adds the page's `sync` to the root Vitest tasks (run, watch, coverage, bench) in `turbo.json` and its `vite.config.mjs` to the root `tsconfig.json`, then runs `npm install` to link the new workspaces (the `apps/*/*` workspace glob finds them) and prettier over them.
- Afterwards: add the new READMEs to the doc index above and rows to the workspace table in [monorepo.md](docs/monorepo.md#workspaces-and-their-dependencies). The app's screen is `apps/<name>/svelte-app/src/lib/components/App.svelte`; `npx turbo run dev --filter=@agoldenhub/<name>-svelte-app` serves it in a browser.
- Changing what new apps get: edit the templates (Handlebars; helpers `{{flat name}}`, `{{ver "<package>"}}` → `*`, failing if the root `package.json` doesn't declare it) or the generator, then scaffold a throwaway app to check it and delete it.

## Where new code goes

| You are adding…                                                                             | Put it in                                                                                                                                                     |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A generic type (no app names or rules) with its guards/helpers, no DOM/Node                 | `packages/types/src/<file>.ts`, exported from its `index.ts` ([README](packages/types/README.md))                                                             |
| An aGoldenHub type the page and the desktop both need                                       | `apps/app-store/svelte-app/src/lib/contract/` (desktop imports it type-only: [contract.md](apps/app-store/svelte-app/docs/contract.md))                       |
| Page code every aGolden page needs, with the DOM but no markup (storage, host calls, theme) | `packages/page/src/<file>.ts`, exported from its `index.ts` ([README](packages/page/README.md))                                                               |
| A screen part every page shows, with state or host calls (no app names)                     | `packages/page-parts/src/`, exported from its `index.ts` ([README](packages/page-parts/README.md))                                                            |
| A generic UI component (no app data, no host calls)                                         | `packages/svelte-components/src/<Name>.svelte`, exported from its `index.ts` ([components.md](packages/svelte-components/docs/components.md))                 |
| A page feature, screen part or page state                                                   | `apps/app-store/svelte-app/src/lib/components/<feature>/` or `apps/app-store/svelte-app/src/lib/state/` ([state.md](apps/app-store/svelte-app/docs/state.md)) |
| Something the page asks the machine to do                                                   | a call: [host-bridge.md → Adding a call](apps/app-store/svelte-app/docs/host-bridge.md#adding-a-call)                                                         |
| Main-process code any aGolden desktop app could use (no app names)                          | `packages/desktop-kit/src/`, in the right layer ([README](packages/desktop-kit/README.md#what-belongs-here))                                                  |
| Desktop main-process code                                                                   | the right layer of `packages/desktop/src/` ([architecture.md](packages/desktop/docs/architecture.md#layer-rules))                                             |
| Android behaviour                                                                           | Java in `apps/app-store/android/app/src/main/java/com/agolden/hub/` ([architecture.md](apps/app-store/android/docs/architecture.md))                          |
| Java two or more aGolden Android apps would otherwise copy                                  | `packages/android-kit/src/main/java/com/agolden/kit/`, per-app values passed in ([README](packages/android-kit/README.md#what-belongs-here))                  |
| A field in the `status` answer                                                              | [contract.md → Changing the contract](apps/app-store/svelte-app/docs/contract.md#changing-the-contract)                                                       |
| A new aGolden app in the list                                                               | data, not code: [catalog.md → Adding an app](apps/app-store/svelte-app/docs/catalog.md#adding-an-app)                                                         |
| A new app (its svelte-app page and windows, linux-appimage, android shells)                 | `npx turbo gen app` ([Starting a new app](#starting-a-new-app))                                                                                               |
| A new workspace                                                                             | [monorepo.md → Adding a workspace](docs/monorepo.md#adding-a-workspace)                                                                                       |

## Conventions

- **Tests** live in each workspace's `tests/` folder, mirroring the source path (`packages/desktop/src/core/status.ts` → `packages/desktop/tests/core/status.test.ts`), and run with Vitest: `npx turbo run test`. Pure logic is tested in Node; Svelte components in jsdom with Testing Library.
- **TypeScript** is strict everywhere: every tsconfig extends a preset from [packages/tsconfig](packages/tsconfig/README.md) (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`…). Node-resolved workspaces write relative imports with `.js`. Don't loosen a preset to make an error go away.
- **Lint**: each workspace has its own `eslint.config.js` built from [packages/eslint-config](packages/eslint-config/README.md); `npm run lint` must pass.
- **Barrels**: a folder with an `index.ts` is imported through it from outside; files inside it import each other directly.
- **Desktop layers**: `base → platform → core → actions → shell`; a folder imports only from layers below it, through their barrels; importing a file starts nothing. Full rules: [architecture.md](packages/desktop/docs/architecture.md#layer-rules).
- **Untrusted values**: everything from the other side of the host bridge, from disk or from GitHub is `unknown` until narrowed with the guards in `@agoldenhub/types` (or `argStr` / `argBool` in desktop call handlers).
- **Hosts decide, the page shows**: version comparison, the app list and anything touching the machine belong to the hosts; the page renders the `status` answer.
- Don't hand-edit generated folders: `apps/*/svelte-app/build`, `packages/desktop/{out,page}`, `packages/desktop-kit/out`, `apps/*/desktop/out`, `apps/*/{windows,linux-appimage}/{out,dist}`, `apps/*/windows/native`, `packages/types/dist`.

## One worktree per agent

Agents never share a checkout: two sessions editing one folder mix their changes into one diff, and each one's lint, tests and commits pick up the other's half-done work.

- **Each agent (session, subagent, workflow agent) works in its own git worktree on its own branch**, branched from the branch it is meant to land in. Worktrees sit in the repo's git-ignored `.worktrees/` folder, named after the branch with `/` turned into `-`: `.worktrees/<kind>-<topic>` on branch `<kind>/<topic>` (e.g. `app/golden-timer`, `test/e2e`). `wt switch -c <branch>` ([.config/wt.toml](.config/wt.toml)) puts them there and runs the setup below itself; by hand, from the repo root:

  ```sh
  git worktree add -b test/e2e .worktrees/test-e2e release/v2.1.0   # from the release branch it lands in (packaging.md#versions)
  cd .worktrees/test-e2e && npm install                 # node_modules is per worktree
  git config core.hooksPath .config/git-hooks                  # hooks too (see Pre-commit)
  ```

  Subagents started with the Agent tool get `isolation: "worktree"`. Run every command from the worktree's own folder; never `cd` back into another checkout.

- **Before you start, check that the folder is yours**: `git status` clean (or only your own changes) and `git worktree list` shows your branch there. Changes in it you didn't make mean another agent is working in it: stop, leave them alone, and move to a worktree of your own.
- **When the work is done** (format, lint, typecheck and tests pass, committed on the worktree's branch), suggest merging it back to the user, don't do it unasked. Say which branch goes into which, and give the commands to run:

  ```sh
  # from the repo root (the main checkout, on the branch it came from)
  git merge --no-ff test/e2e                # into the branch it came from
  git worktree remove .worktrees/test-e2e   # after the merge: the folder…
  git branch -d test/e2e                    # …and the branch
  ```

  If the target branch moved on meanwhile, merge it into the worktree's branch first and rerun the checks there, so the merge back is conflict-free.

## Pre-commit

- **Always configure githooks if fresh clone**: use `git config core.hooksPath .config/git-hooks` to set the correct githooks
