# Page state

The same pattern as [aGoldenHub's](../../../app-store/svelte-app/docs/state.md): runes classes in `.svelte.ts` modules, one exported instance each; components read their fields; actions modules change them and talk to the host. Importing a module starts nothing; [App.svelte](../src/lib/components/App.svelte) loads what is saved before the first render (`loadSaved()`, `history.load()`).

## `agn.s`: what the released app saved, and still does

Everything aGoldenNoise keeps is one JSON object in `localStorage` under `agn.s`, as in every released version. [state/stored.ts](../src/lib/state/stored.ts) reads it once, and writes merged changes 400 ms after the last one (`flush()` on page hide). Fields this version doesn't use are kept, so going back to an older version still finds them. Each feature reads its own fields and checks them (`saved.ts`, valibot schemas built from [@agoldenhub/page's `saved.ts`](../../../../packages/page/README.md)): a field that makes no sense gets its default, a list item that makes no sense (a history entry or speakers without an `id`) is dropped. New history entries and speakers get the id `newId` makes (the time in base 36, then five random characters); ids saved by older versions (the time alone) load as they are:

| Field                                                        | Holds                                                                                                       | Read by                                                      |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `p`                                                          | the sound's settings (`SoundParams`); without it, the first version's `color` / `tone`                      | [sound/saved.ts](../src/lib/components/sound/saved.ts)       |
| `locks`                                                      | `{ key: 1 }`: settings Randomize, Nudge and Reset leave alone                                               | [state/sound.svelte.ts](../src/lib/state/sound.svelte.ts)    |
| `vol`, `hours`, `fmt`                                        | preview volume, length, file type                                                                           | [state/prefs.svelte.ts](../src/lib/state/prefs.svelte.ts)    |
| `hist`, `histView`                                           | history entries, All / Favorites                                                                            | [history/saved.ts](../src/lib/components/history/saved.ts)   |
| `spk`, `spkOn`, `spkKeep`, `spkLock`, `spkModel`, `safeBass` | my speakers and their settings                                                                              | [speakers/saved.ts](../src/lib/components/speakers/saved.ts) |
| `spkKey`                                                     | only in a plain browser, or left by an older version: handed to the host's vault (`agn.spkKey`) and removed | [speakers/key.ts](../src/lib/components/speakers/key.ts)     |

Other keys, shared by every aGolden app (@agoldenhub/page): `agolden-theme`, `agolden-textsize`, `ag-setup-done`, `ag-upd-now`, `ag-autocheck`, `ag-hubbar`.

## Modules

| Module                                                                                  | Export                      | Holds                                                                                                                                     |
| --------------------------------------------------------------------------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| [state/sound.svelte.ts](../src/lib/state/sound.svelte.ts)                               | `sound`                     | the sound's settings and locks; `set` (exact), `toggleLock`                                                                               |
| [state/prefs.svelte.ts](../src/lib/state/prefs.svelte.ts)                               | `prefs`                     | length, file type, preview volume                                                                                                         |
| [state/speakers.svelte.ts](../src/lib/state/speakers.svelte.ts)                         | `speakers`                  | the list, the ones in use and their `limits` (derived), holds, model, Keep the bass safe                                                  |
| [state/host.svelte.ts](../src/lib/state/host.svelte.ts)                                 | `hostInfo`                  | the host's `info` answer: version, platform, whether it can show a file                                                                   |
| [state/ui.svelte.ts](../src/lib/state/ui.svelte.ts)                                     | `tabs`, `toast`             | the tab on screen, the toast                                                                                                              |
| [state/index.ts](../src/lib/state/index.ts)                                             | `heardParams()`             | what is heard and written: the sound, with the bass cut below 40 Hz when Keep the bass safe asks                                          |
| [components/history/history.svelte.ts](../src/lib/components/history/history.svelte.ts) | `history`                   | the list and the view (feature-local)                                                                                                     |
| [components/file/making.svelte.ts](../src/lib/components/file/making.svelte.ts)         | `making`                    | busy, progress, phase, finishing, the outcome (feature-local)                                                                             |
| [components/listen/listen.svelte.ts](../src/lib/components/listen/listen.svelte.ts)     | `listen`                    | playing, and the one `Preview`                                                                                                            |
| [components/speakers/lookup.svelte.ts](../src/lib/components/speakers/lookup.svelte.ts) | `lookup`                    | the name field, the lookup's message, the speakers being edited                                                                           |
| [components/updates/updates.svelte.ts](../src/lib/components/updates/updates.svelte.ts) | `updateLine`, `checkButton` | the update line's message, the newer version found and how the last check ended (`outcome`); the name bar's button (a `CheckButtonState`) |

## Who changes what

Buttons call the feature's `actions.ts`; actions change state and call the host. Every change to the sound goes through [sound/actions.ts](../src/lib/components/sound/actions.ts) (`change` exactly, or Randomize / Nudge / Reset through `applyFree`, which respects locks and, when asked, the speakers' safe range), then `holdToSpeakers()` brings held settings back to the safe line. One effect in `App.svelte` follows `heardParams()`: the preview makes a new loop, and History keeps the sound once it has stayed 2.5 s. While a file is being made, nothing changes the sound.
