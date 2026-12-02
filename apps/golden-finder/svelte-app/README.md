# @agoldenhub/golden-finder-svelte-app (apps/golden-finder/svelte-app)

aGoldenFinder's screen: a SvelteKit (Svelte 5) page built into one self-contained `build/index.html` ([vite.config.mjs](vite.config.mjs): static adapter, hash routing, everything inlined), the way [aGoldenHub's](../../app-store/svelte-app/README.md) is. Give it a picture and it finds the biggest, sharpest copy on the web with the search engines you switch on: Find, History, Settings. The desktop shells copy `build/` into their `page/` and load it with `loadFile()` (a `file://` page, as the released app was, so its saved settings are found). There is no Android version.

## Commands

| Command (from the repo root)                                         | What                                                           |
| -------------------------------------------------------------------- | -------------------------------------------------------------- |
| `npx turbo run dev --filter=@agoldenhub/golden-finder-svelte-app`    | Vite dev server in a browser                                   |
| `npx turbo run build --filter=@agoldenhub/golden-finder-svelte-app`  | `build/` (with its dependencies)                               |
| `npm run typecheck -w @agoldenhub/golden-finder-svelte-app` / `lint` | `svelte-kit sync` + svelte-check, ESLint                       |
| `npm run test -w @agoldenhub/golden-finder-svelte-app`               | Vitest + Testing Library in jsdom; tests in `tests/`, mirrored |

In a plain browser the page shows and a picture can be chosen, but searching needs the desktop app (it fetches other sites and runs the engines): [host-bridge.md](docs/host-bridge.md).

## Layout

| Path                                                               | What                                                                                                                                                                  |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [src/lib/boot.ts](src/lib/boot.ts)                                 | first paint: the saved theme, and the wait for the start setup (`ag-setup-done`)                                                                                      |
| [src/lib/host.ts](src/lib/host.ts), [bridge.ts](src/lib/bridge.ts) | the `window.*` functions the desktop app calls, and the call transport (`HUBW`): [host-bridge.md](docs/host-bridge.md)                                                |
| [src/lib/links.ts](src/lib/links.ts)                               | Open a found copy's page, copy its link                                                                                                                               |
| [src/lib/state/](src/lib/state/)                                   | the tab, the toast, the host's version, the hub bar: [state.md](docs/state.md)                                                                                        |
| [src/lib/match/](src/lib/match/)                                   | is it the same picture: a 16 × 16 difference fingerprint (mirrored and cropped too), the "blown up from a small copy" check, the found copies' order and the best one |
| [src/lib/addresses/](src/lib/addresses/)                           | which addresses are pictures, which sites to skip, each site's full-size address, the pictures named on a page                                                        |
| `src/lib/components/`                                              | `App.svelte` (root) and one folder per feature, below                                                                                                                 |
| `components/find/`                                                 | the Find tab: the picture in, the search, the copies found                                                                                                            |
| `components/options/`                                              | Settings → Where to look, How to look, Saving (`agoldenfinder:opt`)                                                                                                   |
| `components/history/`                                              | the History tab and its switch (`agoldenfinder:hist`)                                                                                                                 |
| `components/settings/`, `setup/`, `updates/`                       | the Settings page and its shared cards, the start setup's steps, the shared update line and card with this app's name                                                 |

Every feature folder keeps words (`texts.ts`, English and French), data, pure logic, state and markup apart: [page-architecture.md](../../../.claude/skills/create-agolden-app/references/page-architecture.md). Imports across folders go through the folder's `index.ts`.

Generated, git-ignored: `build/`, `.svelte-kit/`.
