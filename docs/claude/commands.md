# Commands

Install once at the root with npm (the `packageManager` field pins its version): `npm install`. It installs every workspace and links them to each other.

| Root command              | What                                                                                                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run build`           | build every workspace in dependency order (cached)                                                                                                                             |
| `npm run dev`             | Vite dev server for the page (no host: host calls fail in a plain browser)                                                                                                     |
| `npm start`               | build the desktop app for this system (windows / linux-appimage) and its dependencies, run it                                                                                  |
| `npm run dist`            | Windows portable `.exe` in `apps/app-store/windows/dist/` (`dist:linux`: AppImage in `apps/app-store/linux-appimage/dist/`)                                                    |
| `npm run apk`             | Android APK, in the pinned toolchain (`nix/android`) when JDK 17 + SDK aren't set up; release with the signing env, else a debug APK                                           |
| `npm run deps`            | non-npm dependencies in every workspace that has a `deps` script (Android: Gradle); npm ones come from `npm install`                                                           |
| `npm run test`            | every workspace's tests in one Vitest run (Vitest projects; `test:watch` to watch): [monorepo.md](../monorepo.md#vitest-projects)                                              |
| `npm run test:workspaces` | Vitest in every workspace, one turbo task each (cached; what CI runs)                                                                                                          |
| `npm run e2e`             | end-to-end tests: the built page in Chrome and Firefox through WebdriverIO, with a fake host ([svelte-app README](../../apps/app-store/svelte-app/README.md#end-to-end-tests)) |
| `npm run coverage`        | `npm run test` with V8 coverage; report in `coverage/` (`index.html`, `coverage-summary.json`): [monorepo.md](../monorepo.md#coverage)                                         |
| `npm run bench`           | every workspace's `tests/**/*.bench.ts` in one Vitest run (never cached): [monorepo.md](../monorepo.md#benchmarks)                                                             |
| `npm run typecheck`       | every workspace, plus the root `*.mjs` files                                                                                                                                   |
| `npm run lint`            | ESLint in every workspace                                                                                                                                                      |
| `npm run format`          | Prettier over the repo (tabs, single quotes, width 100: `"prettier"` in [package.json](../../package.json))                                                                    |
| `npm run check-format`    | Prettier in check mode: lists unformatted files, fails if any (CI runs it with `lint`, `typecheck`, `test:workspaces`)                                                         |

Before committing: `npm run format`, then `lint`, `typecheck`, `test`. The [pre-commit hook](../monorepo.md#pre-commit-hook) checks the same on staged and affected files.

## Narrowing to some workspaces

Turbo's `--filter` (by package name) still runs the `^build` of their dependencies first:

```sh
npx turbo run test --filter=@agoldenhub/desktop                      # desktop tests only
npx turbo run typecheck --filter=@agoldenhub/app-store-svelte-app    # builds types first, then checks the page
npx turbo run lint --filter='./packages/*'                           # by folder
npx turbo run build --filter=@agoldenhub/types...                    # types and everything that depends on it
```

`npm run <script> -w <name>` runs one workspace's script directly, without turbo and without building its dependencies.

## Package names

`@agoldenhub/app-store-svelte-app`, `@agoldenhub/desktop`, `@agoldenhub/desktop-kit`, `@agoldenhub/app-store-windows`, `@agoldenhub/app-store-linux-appimage`, `@agoldenhub/app-store-android`, `@agoldenhub/golden-timer-svelte-app`, `@agoldenhub/golden-timer-windows`, `@agoldenhub/golden-timer-linux-appimage`, `@agoldenhub/golden-timer-android`, `@agoldenhub/golden-noise-svelte-app`, `@agoldenhub/golden-noise-desktop`, `@agoldenhub/golden-noise-windows`, `@agoldenhub/golden-noise-linux-appimage`, `@agoldenhub/golden-noise-android`, `@agoldenhub/golden-finder-svelte-app`, `@agoldenhub/golden-finder-desktop`, `@agoldenhub/golden-finder-windows`, `@agoldenhub/golden-finder-linux-appimage`, `@agoldenhub/golden-finder-android`, `@agoldenhub/types`, `@agoldenhub/svelte-components`, `@agoldenhub/page`, `@agoldenhub/golden-timer-desktop`, `@agoldenhub/electron`, `@agoldenhub/page-parts`.
