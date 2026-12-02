# State and saved data

The page's runes state: a class per module with `$state` fields and one exported instance ([state.md of the hub](../../../app-store/svelte-app/docs/state.md) explains the pattern). Nothing starts when a module is imported; `App.svelte` loads what is saved and starts the rest.

| Module                                                                                  | Holds                                                    | Written by                                             |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------ |
| [state/ui.svelte.ts](../src/lib/state/ui.svelte.ts)                                     | the tab (`find`, `hist`, `set`), the toast               | the tabs, actions                                      |
| [state/host.svelte.ts](../src/lib/state/host.svelte.ts)                                 | the version the desktop app gave (`info`)                | `App.svelte`                                           |
| [state/hubBar.ts](../src/lib/state/hubBar.ts)                                           | the aGoldenHub bar (`ag-hubbar`, @agoldenhub/page-parts) | Settings → aGoldenHub                                  |
| [components/options/options.svelte.ts](../src/lib/components/options/options.svelte.ts) | the search settings                                      | Settings → Where to look, How to look, Saving, History |
| [components/history/history.svelte.ts](../src/lib/components/history/history.svelte.ts) | the searches kept                                        | a search ending (only while History is on)             |
| [components/updates/updater.ts](../src/lib/components/updates/updater.ts)               | the update line (the shared `Updater`)                   | Check for updates, Update to vX                        |

## Saved data (`localStorage`, the released app's keys)

The page is a `file://` page in `~/aGolden/aGoldenFinder/Settings` (the desktop app's `userData`), as the released app was, so what users have saved is found. Keys this version doesn't use are left alone.

| Key                                                                                 | Shape                                                                                                                                                                                                                                      | Parser                                                     |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| `agoldenfinder:opt`                                                                 | `{ pages, loose, small, auto, save, hist, depth: 'quick' \| 'normal' \| 'deep', sort: 'size' \| 'match', eng: { yandex, google, bing, tineye, saucenao, iqdb } }`, all `false` at first; other fields (the released `ai`) kept as they are | [options/saved.ts](../src/lib/components/options/saved.ts) |
| `agoldenfinder:hist`                                                                | up to 25 `{ at, thumb, w, h, n, best: { url, w, h, host, page } \| null }`, newest first                                                                                                                                                   | [history/saved.ts](../src/lib/components/history/saved.ts) |
| `ag-setup-done`, `ag-autocheck`, `ag-upd-now`, `ag-hubbar`, the theme and text size | the shared ones, kept by @agoldenhub/page and page-parts                                                                                                                                                                                   | those packages                                             |

The search's own state is not saved: [components/find/state.svelte.ts](../src/lib/components/find/state.svelte.ts) holds the picture looked up, the run (one at a time: a new picture, Stop or Another picture ends it, and answers of an ended run are ignored), the copies saved during this picture's searches and the copy shown large. A finished run hands its result to History (`keep`, which keeps it only while History is on) and, when Save the best one by itself is on and the best copy is bigger than the picture, saves it.
