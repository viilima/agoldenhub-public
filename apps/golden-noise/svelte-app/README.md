# @agoldenhub/golden-noise-svelte-app (apps/golden-noise/svelte-app)

aGoldenNoise's screen: a SvelteKit (Svelte 5) page built into one self-contained `build/index.html`, the way [aGoldenHub's](../../app-store/svelte-app/README.md) is. It makes long noise files that loop with no gap: the sound's settings, Listen, sound codes, history, the file (MP3 or WAV), the user's speakers and their safe limits (with an optional Claude lookup), and Settings.

[vite.config.mjs](vite.config.mjs): static adapter, hash routing, everything inlined, except the MP3 encoder: lamejs (LGPL, `@breezystack/lamejs`) is written next to `index.html` as `lamejs.js` with `lamejs-LICENSE.txt`, and [lame.ts](src/lib/components/file/lame.ts) loads it only when an MP3 is made, so it costs nothing at start and stays a separate library. The shells show this build: the desktop ones copy `build/` into their `page/`, Android ships it as its assets (`file:///android_asset/index.html`, the released app's address, so its saved settings are found).

## Commands

| Command (from the repo root)                                       | What                                                           |
| ------------------------------------------------------------------ | -------------------------------------------------------------- |
| `npx turbo run dev --filter=@agoldenhub/golden-noise-svelte-app`   | Vite dev server in a browser                                   |
| `npx turbo run build --filter=@agoldenhub/golden-noise-svelte-app` | `build/` (with its dependencies)                               |
| `npm run typecheck -w @agoldenhub/golden-noise-svelte-app`         | `svelte-kit sync` + `svelte-check`                             |
| `npm run lint -w @agoldenhub/golden-noise-svelte-app`              | ESLint                                                         |
| `npm run test -w @agoldenhub/golden-noise-svelte-app`              | Vitest + Testing Library in jsdom; tests in `tests/`, mirrored |

In a plain browser the page works except what needs a host: Listen plays, but Create the file is off (with a sentence saying why), there is no Updates card, and the Claude key stays in `agn.s`.

## Layout

| Path                                                               | What                                                                                                                                                                                         |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [src/lib/boot.ts](src/lib/boot.ts)                                 | first paint: the saved theme, and the wait for the start setup (`ag-setup-done`)                                                                                                             |
| [src/lib/host.ts](src/lib/host.ts), [bridge.ts](src/lib/bridge.ts) | the `window.*` functions the hosts call, and the call transport (`HUBW` / `HUBA`): [host-bridge.md](docs/host-bridge.md)                                                                     |
| [src/lib/state/](src/lib/state/)                                   | shared runes state and `agn.s`: [state.md](docs/state.md)                                                                                                                                    |
| [src/lib/engine/](src/lib/engine/)                                 | the noise: `filters.ts`, `render.ts` (the seamless loop; random numbers and progress passed in), `preview.ts` (Listen)                                                                       |
| [src/lib/components/](src/lib/components/)                         | `App.svelte` (root), `MakeTab`, `SettingsTab`, and one folder per feature, below                                                                                                             |
| `components/sound/`                                                | the settings as data (`presets.ts`), their saved shape, names / Grey / Randomize / Nudge / Reset / locks (`model.ts`), cards                                                                 |
| `components/code/`                                                 | `AGN1-…` sound codes (the released format) and the code field                                                                                                                                |
| `components/listen/`                                               | Listen and the moving line                                                                                                                                                                   |
| `components/history/`                                              | every sound settled on, ★ favorites, the newest 50 others                                                                                                                                    |
| `components/file/`                                                 | length, file type, building the loop (`build.ts`), writing it through the host (`bridge.ts`, `actions.ts`)                                                                                   |
| `components/speakers/`                                             | My speakers, their safe limits (`model.ts`), the Claude lookup (`lookup.ts`; Claude's errors put in the page's language by their `ClaudeError` code), the key in the host's vault (`key.ts`) |
| `components/updates/`, `components/setup/`                         | the name bar (shared `NameBar`, its icon in `src/lib/assets/name-bar.png`) with Check for updates, the update line, the updates card and the version footer; the start setup's steps         |
| [src/lib/styles/noise.css](src/lib/styles/noise.css)               | page-wide rules only this page uses (section titles, hints, rows, fields, tabs)                                                                                                              |

Every feature folder keeps words (`texts.ts`: its [@agoldenhub/i18n](../../../packages/i18n/README.md) messages, `noise_<feature>_*` in `packages/i18n/messages/golden-noise/`), data, pure logic, state and markup apart: [page-architecture.md](../../../.claude/skills/create-agolden-app/references/page-architecture.md).

Imports across folders go through the folder's barrel; inside a folder, files import each other directly. Two barrels per feature where needed:

- `index.ts`: what the rest of the page uses (actions, cards, the feature's state).
- `data.ts` (`sound/`, `speakers/`, `file/`): the component-free way in: data, words and pure logic (`file/`: its presets and `making`), with no state of `state/`, no actions and no components. `state/`, `engine/` and other features' pure files and actions import these, since going through `index.ts` (which pulls in the cards) would be an import cycle. A `data.ts` file never imports an `index.ts`.
- The `texts.ts` files read their messages from `@agoldenhub/i18n` (not `state/`), so `data.ts` can carry the words without a cycle. They are read once, when the page loads: picking another language reloads the page.
- One exception: `code/actions.ts` imports `sound/actions.ts` itself, as `sound/index.ts` shows `CodeField`, whose actions these are.

Generated, git-ignored: `build/`, `.svelte-kit/`.
