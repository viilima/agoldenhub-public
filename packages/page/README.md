# @agoldenhub/page

Page code every aGolden page shares that needs the DOM but draws nothing. Components live in [@agoldenhub/svelte-components](../svelte-components/README.md); DOM-free types and helpers in [@agoldenhub/types](../types/README.md).

| Module                       | What                                                                                                                                                                                                                                           |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [bridge.ts](src/bridge.ts)   | `hostBridge({ desktop, android, noHost })`: `call` / `callRecord` over the desktop host (a promise) and the Android host (an id, answered through `onCallDone`); the app says where its hosts put their bridges and what a plain browser shows |
| [storage.ts](src/storage.ts) | `read`, `write`, `remove`, `readJson`, `writeJson`: `localStorage` that never throws (missing or full storage gives the fallback, a failed write is ignored)                                                                                   |

## What belongs here

Code a second aGolden page would otherwise copy: it touches `window`, `document` or `localStorage`, knows no app (no app names, keys or words: those are passed in), and starts nothing when imported. A component goes to svelte-components; a pure helper with no DOM goes to types.

## Commands

| Command                                           | What                        |
| ------------------------------------------------- | --------------------------- |
| `npx turbo run test --filter=@agoldenhub/page...` | its tests, and every page's |
| `npm run typecheck -w @agoldenhub/page`           | svelte-check                |
| `npm run lint -w @agoldenhub/page`                | ESLint                      |
