# State and saved data

The page's state is runes classes in `.svelte.ts` modules, one exported instance each; features write their own, actions call the host and then write state ([page-architecture](../../../../.claude/skills/create-agolden-app/references/page-architecture.md#state)).

| Module                                 | Holds                                                       | Written by             |
| -------------------------------------- | ----------------------------------------------------------- | ---------------------- |
| `state/host.svelte.ts` `hostInfo`      | the `info` answer: version, platform, canShow, canShare     | App.svelte at start    |
| `state/ui.svelte.ts` `tabs`, `toast`   | Specs or Settings; the toast                                | the tabs, Android Back |
| `state/updater.ts` `updater`           | the update line (@agoldenhub/page-parts `SelfUpdates`)      | its own actions        |
| `state/hubBar.ts` `hubBar`             | the aGoldenHub bar (@agoldenhub/page-parts)                 | Settings → aGoldenHub  |
| `components/report/report.svelte.ts`   | the report, when it was read, the scan's state, the level   | `report/actions.ts`    |
| `components/exports/exports.svelte.ts` | the last saved files, the note under the buttons, auto-save | `exports/actions.ts`   |
| `components/explain/explain.svelte.ts` | Claude's answer                                             | `explain/actions.ts`   |
| `components/savedir/savedir.svelte.ts` | where files are saved, the outcome line                     | `savedir/actions.ts`   |

## Saved on the device

The released app's keys, unchanged, so its users keep their choices. Each `agoldenspecs:<name>` entry is one JSON value (`state/stored.ts`); each feature checks its own value and falls back to its default.

| Key                                                                                             | Value                                                                                                                              | Owner                        |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `agoldenspecs:level`                                                                            | 0 Minimal … 3 Highly detailed (default 2)                                                                                          | `report/saved.ts`            |
| `agoldenspecs:autoSave`                                                                         | `true` when a report is saved by itself                                                                                            | `exports/saved.ts`           |
| `agoldenspecs:savedPrint`                                                                       | the fingerprint of the last saved report                                                                                           | `exports/saved.ts`           |
| `agc.key`                                                                                       | raw text: the Claude key, only in a plain browser or until the host takes it (then kept encrypted by the host under the same name) | `explain/key.ts`             |
| `agolden-theme`, `agolden-textsize`, `ag-setup-done`, `ag-hubbar`, `ag-autocheck`, `ag-upd-now` | shared by every aGolden app                                                                                                        | @agoldenhub/page, page-parts |
