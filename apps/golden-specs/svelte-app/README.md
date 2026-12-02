# @agoldenhub/golden-specs-svelte-app (apps/golden-specs/svelte-app)

aGoldenSpecs's screen: a SvelteKit (Svelte 5) page built into one self-contained `build/index.html` ([vite.config.mjs](vite.config.mjs): static adapter, hash routing, everything inlined), the way [aGoldenHub's](../../app-store/svelte-app/README.md) is. The three shells next to it show this build: the desktop ones copy it into their `page/`, Android reads it as its assets.

| Command                                                             | What                         |
| ------------------------------------------------------------------- | ---------------------------- |
| `npx turbo run dev --filter=@agoldenhub/golden-specs-svelte-app`    | Vite dev server in a browser |
| `npx turbo run build --filter=@agoldenhub/golden-specs-svelte-app`  | `build/`                     |
| `npm run typecheck -w @agoldenhub/golden-specs-svelte-app` / `lint` | svelte-check, ESLint         |

| `npx turbo run test --filter=@agoldenhub/golden-specs-svelte-app` | Vitest (jsdom) |

In a plain browser (`dev`) there is no host: the page shows a preview report of the browser itself, and saving downloads the files.

## Layout

| Path                                     | What                                                                                                                                |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/boot.ts`                        | first paint: the saved theme, the start setup's veil                                                                                |
| `src/lib/bridge.ts`, `src/lib/host.ts`   | the host transport (`call`), and every `window.*` function hosts call ([docs/host-bridge.md](docs/host-bridge.md))                  |
| `src/lib/contract/`                      | the `scan` report both collectors send (`parseReport`); the desktop imports it type-only (`./contract` export)                      |
| `src/lib/state/`                         | what several features read: host info, the tab, the hub bar, the updater, the `agoldenspecs:` keys ([docs/state.md](docs/state.md)) |
| `src/lib/components/report/`             | the scan, the four levels, the cards, maker links, Minimal with Copy (the example feature: data, model, state, actions, components) |
| `src/lib/components/exports/`            | Save as JPEG + TXT, the quick summary picture (canvas), open / share / folder, auto-save                                            |
| `src/lib/components/explain/`            | ✨ Explain it with the user's Claude key (kept by the host), Settings → Claude                                                      |
| `src/lib/components/savedir/`            | Settings → Where files are saved                                                                                                    |
| `src/lib/components/settings/`, `setup/` | the Settings tab and the start setup's steps (the same cards)                                                                       |
| `src/lib/components/App.svelte`          | the screen: update line, tabs, hub bar, start setup                                                                                 |
| `tests/`                                 | mirrors `src/lib`                                                                                                                   |

Shared parts come from [@agoldenhub/page](../../../packages/page/README.md), [@agoldenhub/page-parts](../../../packages/page-parts/README.md) and [@agoldenhub/svelte-components](../../../packages/svelte-components/README.md).

Generated, git-ignored: `build/`, `.svelte-kit/`.
