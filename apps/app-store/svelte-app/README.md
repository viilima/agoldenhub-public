# @agoldenhub/app-store-svelte-app

The aGoldenHub screen: a SvelteKit (Svelte 5) page built into one self-contained `build/index.html`. Both hosts load it from disk: the desktop app copies it into `packages/desktop/page/` and opens it with `loadFile` ([packaging](../../../packages/desktop/docs/packaging.md)); the Android app ships `build/` as its assets and opens `file:///android_asset/index.html` ([android](../android/docs/architecture.md)).

[vite.config.mjs](vite.config.mjs) makes that possible: `adapter-static` (no server), hash routing (works from `file://`), `bundleStrategy: 'inline'` and an unlimited `assetsInlineLimit` (every script, style and image goes into `index.html`). Files in [static/](static/) (`catalog.json`, `admin-can.json`, icons) are copied next to it for the hosts to read.

## Commands

| Command (from the repo root)                            | What                                                                                                                               |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                           | Vite dev server for this workspace (builds `@agoldenhub/types` first)                                                              |
| `npm run build -w @agoldenhub/app-store-svelte-app`     | `vite build` → `build/`. Use `npx turbo run build --filter=@agoldenhub/app-store-svelte-app` to build dependencies too.            |
| `npm run typecheck -w @agoldenhub/app-store-svelte-app` | `svelte-kit sync` + `svelte-check`                                                                                                 |
| `npm run lint -w @agoldenhub/app-store-svelte-app`      | ESLint                                                                                                                             |
| `npm run test -w @agoldenhub/app-store-svelte-app`      | `svelte-kit sync` (the tsconfig extends the generated `$app/tsconfig`) + Vitest + Testing Library in jsdom; tests live in `tests/` |

In a plain browser (`npm run dev`) the page renders, but there is no host: every host call rejects with "Open this inside the aGoldenHub app." To see real data, build and run the desktop app (`npm start` at the root).

## Layout

| Path                                                     | What                                                                                                                                                                                                         |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [src/routes/](src/routes/)                               | `+layout.svelte` (imports `boot.ts`, `theme.css`, global styles) and `+page.svelte` (renders `Hub`)                                                                                                          |
| [src/lib/boot.ts](src/lib/boot.ts)                       | first paint, before any component: saved theme on `<html>`, hides the page until the start setup is ready (`paintSavedTheme`, `paintSetupWait` from @agoldenhub/page)                                        |
| [src/lib/host.ts](src/lib/host.ts)                       | `installHostApi()`: every `window.*` function the hosts call ([host-bridge.md](docs/host-bridge.md))                                                                                                         |
| [src/app.d.ts](src/app.d.ts)                             | types of everything on `window` (host-injected and page-exposed)                                                                                                                                             |
| [src/lib/contract/](src/lib/contract/)                   | the `status` contract (`HubInfo`, `AppEntry`, `parseHubInfo`…) and `catalog.json` types; exported to packages/desktop as `./contract` ([contract.md](docs/contract.md))                                      |
| [src/lib/state/](src/lib/state/)                         | shared runes state ([state.md](docs/state.md))                                                                                                                                                               |
| [src/lib/components/](src/lib/components/)               | screen parts: `Hub.svelte` (root), tabs, cards, dialogs                                                                                                                                                      |
| [src/lib/components/hub/](src/lib/components/hub/)       | the app list: `bridge.ts` (host calls), `actions.ts` / `updating.ts` (what buttons do), `model.ts` (pure status/order logic), `start.ts`                                                                     |
| [src/lib/components/setup/](src/lib/components/setup/)   | the first-run "Start setup": the hub's steps (its Settings cards) and its `Walkthrough`; the screens are [@agoldenhub/svelte-components](../../../packages/svelte-components/docs/components.md#start-setup) |
| [src/lib/components/danger/](src/lib/components/danger/) | Settings → Danger zone (reset / uninstall the hub)                                                                                                                                                           |
| [src/lib/claude/](src/lib/claude/)                       | optional "What's new" summaries with the user's own Claude API key (stored on the device, sent only to `api.anthropic.com`)                                                                                  |
| [src/lib/styles/](src/lib/styles/)                       | page-wide CSS that code outside components needs                                                                                                                                                             |
| `src/lib/assets/apps/<key>.png`                          | app icons, inlined into the page (and copied to the desktop's `page/apps/`)                                                                                                                                  |
| [static/](static/)                                       | `catalog.json`, `admin-can.json` ([catalog.md](docs/catalog.md)), `icon.png`, `icon.ico`                                                                                                                     |

## Conventions

- Import app code through the `#lib/*` alias (`package.json` `imports`), e.g. `import { hub } from '#lib/state/index.js'`. A folder with an `index.ts` is imported through it from outside; files inside it import each other directly.
- The aGoldenHub status contract and catalog types live in [src/lib/contract/](src/lib/contract/) ([contract.md](docs/contract.md)); device storage, the host call transport, theme and text size from [@agoldenhub/page](../../../packages/page/README.md), generic types and guards come from [@agoldenhub/types](../../../packages/types/README.md), generic UI from [@agoldenhub/svelte-components](../../../packages/svelte-components/README.md).
- The page never compares versions or reads the catalog: the host's `status` answer says everything ([contract.md](docs/contract.md)).

## Docs

- [docs/state.md](docs/state.md): the runes state modules and how components use them
- [docs/host-bridge.md](docs/host-bridge.md): how the page talks to the desktop and Android hosts
- [docs/contract.md](docs/contract.md): the `status` answer both hosts send and how to change it
- [docs/catalog.md](docs/catalog.md): `catalog.json` and `admin-can.json`, adding an app
