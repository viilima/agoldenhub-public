# @agoldenhub/page

Page code every aGolden page shares that needs the DOM but draws nothing. Components live in [@agoldenhub/svelte-components](../svelte-components/README.md); DOM-free types and helpers in [@agoldenhub/types](../types/README.md).

| Module                                       | What                                                                                                                                                                                                                                                                                                      |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [bridge.ts](src/bridge.ts)                   | `hostBridge({ desktop, android, noHost })`: `call` / `callRecord` over the desktop host (a promise) and the Android host (an id, answered through `onCallDone`); the app says where its hosts put their bridges and what a plain browser shows                                                            |
| [themes.ts](src/themes.ts)                   | the three themes, `THEME_KEY` (`agolden-theme`, every app), `savedTheme()` (saved, else the system's light / dark), `paintSavedTheme()`: the first paint, called by each page's boot module                                                                                                               |
| [theme.svelte.ts](src/theme.svelte.ts)       | `theme`: the theme on screen; `set(name)` saves it, writes `data-agtheme` and tells Android's bars (`window.agAndroid.theme`); until one is saved it follows the system's light / dark while running                                                                                                      |
| [textsize.svelte.ts](src/textsize.svelte.ts) | `textSize`: the page's zoom in fixed steps (`agolden-textsize`); `apply()`, `bigger()` / `smaller()` / `reset()`, `key()`, `listen()` for Ctrl + / − / 0 and Ctrl + wheel, and `start()`, which does both and exposes `window.agTextSize` for the desktop host (called once by the page, never on import) |
| [files.ts](src/files.ts)                     | `readAsDataUrl(file)`: a file the user picked as a `data:` URL (to keep in storage), `null` when it can't be read                                                                                                                                                                                         |
| [language.ts](src/language.ts)               | `isFrench`: the page's language from `<html lang>` (French or English), read once                                                                                                                                                                                                                         |
| [storage.ts](src/storage.ts)                 | `read`, `write`, `remove`, `readJson`, `writeJson`: `localStorage` that never throws (missing or full storage gives the fallback, a failed write is ignored)                                                                                                                                              |

## What belongs here

Code a second aGolden page would otherwise copy: it touches `window`, `document` or `localStorage`, knows no app (no app names, keys or words: those are passed in), and starts nothing when imported, with one exception: `theme` paints the saved theme and follows the system's light/dark the moment it is imported, so the page never shows in the wrong colours. A component goes to svelte-components; a pure helper with no DOM goes to types.

## Commands

| Command                                           | What                        |
| ------------------------------------------------- | --------------------------- |
| `npx turbo run test --filter=@agoldenhub/page...` | its tests, and every page's |
| `npm run typecheck -w @agoldenhub/page`           | svelte-check                |
| `npm run lint -w @agoldenhub/page`                | ESLint                      |
