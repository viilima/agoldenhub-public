# Wiring the scaffold

`npx turbo gen app --args <name> <Title>` ([generator](../../../../turbo/generators/config.ts), [how to use it](../../../../docs/claude/new-app.md)) creates `apps/<name>/{svelte-app,windows,linux-appimage,android}`. What it creates is a starting point, well short of [apps/app-store](../../../../apps/app-store/README.md): a page that shows the product name, two Electron shells that open a window, a WebView. This file lists what is missing and where each fix belongs.

## Contents

- [Template or app?](#template-or-app)
- [The page workspace](#the-page-workspace)
- [The repository's own files](#the-repositorys-own-files)
- [Identity of an existing app](#identity-of-an-existing-app)
- [Check](#check)

## Template or app?

Ask of every gap: _would the next new app need this too?_

- **Yes** → fix it in `turbo/generators/templates/app/` (and [config.ts](../../../../turbo/generators/config.ts) if it needs an action), in a commit of its own, **before** scaffolding. That is the same "shared before new" rule applied to the generator: otherwise every app is wired by hand, each a little differently. Templates are Handlebars; a dependency version is written `{{ver "vitest"}}`, which writes `"*"` and fails unless the root `package.json` declares that package (it holds every version: [monorepo.md → Dependency versions](../../../../docs/monorepo.md#dependency-versions)), so versions cannot drift. First check whether somebody already did it:

  ```sh
  grep -c '#lib' turbo/generators/templates/app/svelte-app/package.json     # 0: not yet
  ls turbo/generators/templates/app/svelte-app/                              # vitest.config.ts, tests/ there?
  ```

- **No** (it is about this app: its identity, its features) → do it in `apps/<name>/` after scaffolding.

After changing templates, the real scaffold is the test: run the gates on the new workspaces right away, and fix the template (not the output) if something is off. The template folder is ignored by Prettier and holds placeholders, so read a template next to the hub's real file when in doubt.

## The page workspace

`apps/<name>/svelte-app` must end up equivalent to [apps/app-store/svelte-app](../../../../apps/app-store/svelte-app/README.md). Copy from the hub's files; don't write these from memory.

| Missing in the scaffold               | What to add                                                                                                                                                                                                          | Copy from (hub)                                                                       |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| the `#lib/*` alias                    | `"imports": { "#lib/*": "./src/lib/*" }` in `package.json`; app code is imported as `#lib/state/index.js`                                                                                                            | `package.json`                                                                        |
| the shared packages                   | `"dependencies": { "@agoldenhub/types": "*", "@agoldenhub/svelte-components": "*" }`                                                                                                                                 | `package.json`                                                                        |
| tests                                 | script `"test": "svelte-kit sync && vitest run"`; devDependencies `vitest`, `jsdom`, `@testing-library/svelte`, `@testing-library/jest-dom`, at the hub's versions                                                   | `package.json`, `vitest.config.ts`, `tests/setup.ts`                                  |
| tests are type-checked                | `"include": ["src", "tests"]` in `tsconfig.json`                                                                                                                                                                     | `tsconfig.json`                                                                       |
| the theme and first paint             | `src/routes/+layout.svelte` importing, in this order: the first-paint module, `@agoldenhub/svelte-components/theme.css`, the app's page-wide CSS. `+page.svelte` renders one root component from `#lib/components/`. | `src/routes/+layout.svelte`, `src/routes/+page.svelte`                                |
| the scaffold's own colours            | delete the `<style>` block of the placeholder `+page.svelte` (black and gold written by hand): colours come from the theme                                                                                           | —                                                                                     |
| types of what is on `window`          | `src/app.d.ts`: everything the hosts inject (all optional: a plain browser has none) and everything the page exposes                                                                                                 | `src/app.d.ts`                                                                        |
| types the desktop side needs          | only once there are any: `"exports": { "./package.json": "./package.json", "./contract": { "types": "./src/lib/contract/index.ts" } }`                                                                               | `package.json`, [contract.md](../../../../apps/app-store/svelte-app/docs/contract.md) |
| the README's layout table and `docs/` | grow them as the app grows (Phase 10)                                                                                                                                                                                | `README.md`, `docs/`                                                                  |

Run `npm install` at the root after changing any `package.json`.

## The repository's own files

Three files outside the app know about each page by name. They cannot come from a template; the generator edits the first two itself (check they did), the docs are edited by hand:

- **[turbo.json](../../../../turbo.json)**: add `"@agoldenhub/<name>-svelte-app#sync"` to `dependsOn` of both `//#vitest:run` and `//#vitest:watch`. The root `npm run test` runs every workspace's tests in one Vitest process; the page's `tsconfig.json` extends a file that only `svelte-kit sync` generates, so without this the run leans on leftovers from an earlier build and can fail on a fresh clone.
- **[tsconfig.json](../../../../tsconfig.json)** (root): add `apps/<name>/svelte-app/vite.config.mjs` to `include`, next to the hub's, so the root typecheck covers it.
- **Docs**: a line per new README in [docs/claude/doc-index.md](../../../../docs/claude/doc-index.md) and the package names in [docs/claude/commands.md](../../../../docs/claude/commands.md#package-names), a row per workspace in [docs/monorepo.md](../../../../docs/monorepo.md#workspaces-and-their-dependencies). Any new environment variable a build reads must be declared in `turbo.json` or lint fails ([monorepo.md](../../../../docs/monorepo.md#environment-variables)).

The root [vitest.config.mjs](../../../../vitest.config.mjs) finds `apps/*/*/vitest.config.ts` by itself; nothing to add there.

## Identity of an existing app

Skip this for a brand-new app. For an app that people already have installed, the scaffold's made-up ids must be replaced by the real ones before the first build, or the new version installs beside the old one and starts empty. Where the real values are: the source repository (the inventory prints them) and the app's entry in the hub's [catalog.json](../../../../apps/app-store/svelte-app/static/catalog.json) ([fields](../../../../apps/app-store/svelte-app/docs/catalog.md)), which is how the hub finds the installed app. The two must agree; if they don't, ask the user which is right.

| What                        | Scaffold writes                   | Set it in                                                                                             |
| --------------------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Android application id      | `com.agolden.<flatname>`          | `android/app/build.gradle` `applicationId` (the `namespace` and Java package may stay the scaffold's) |
| Android signing alias       | `<flatname>`                      | `android/app/build.gradle` (`KS_ALIAS` default): updates install only when signed with the same key   |
| Android `minSdk`            | the generator's value             | `android/app/build.gradle`: raising it drops phones the old app supported; ask first                  |
| desktop app id              | `ca.sirgoldentaco.<flatname>`     | `windows/` and `linux-appimage/electron-builder.config.cjs`                                           |
| program and file names      | `<Title>.exe`, `<Title>.AppImage` | same files; must match the catalog's `exe` / `file`                                                   |
| where it keeps its data     | nothing yet                       | wherever the main process decides the folder: the same folder as before, or a one-time copy from it   |
| saved-data keys in the page | none                              | [porting.md](porting.md#saved-data)                                                                   |

## Check

```sh
node .claude/skills/create-agolden-app/scripts/check-app.mjs <name>
npx turbo run lint typecheck test build --filter='./apps/<name>/*' --output-logs=errors-only --log-order=grouped
npm run test        # the root run: proves the turbo.json line
```

The checker's MUST FIX list is empty and the page has at least one real test before the first commit.
