# aGoldenTimer app build

Hand-over note for whoever continues (skill: `create-agolden-app`). It lists what is left. Keep it near 50 lines: delete detail when a step is done.

Branch: `app/golden-timer`
Base: `v2` (at `000b13b`; the generator commit `9604d55` is this branch's first)
Worktree: `/home/vii/repos/agoldenhub-public.v2-golden-timer`
Source: `https://github.com/SirGoldenTaco/agoldentimer-public` (clone it again outside the repository; it is not kept)
Status: in progress
Working tree: clean; all gates green

## Resume

1. Go to the worktree, `git switch app/golden-timer`, `npm install`.
2. `node .claude/skills/create-agolden-app/scripts/check-app.mjs golden-timer` and `git log --oneline -8`: believe them over this note, then fix the note.
3. Continue at the first unticked line below. Don't re-ask what Decisions answers.

## Decisions (the user's answers; "default" = nobody answered, recommended option taken)

- Helpers (subagents): yes
- Scope of the first version: main parts first (coin and dice, random timer, timers and presets, log and chart, settings); alarms, ringing while closed, bubble, widget, tray come next
- Keep existing users' saved data and ids: yes (same `ff.*` keys; ids already match catalog `flipfuse`)
- French coin words Face / Pile, "Pile ou face": confirmed
- Look: the hub's (system font, shared theme); the app's fonts are not brought over
- Share generic hub page code by moving it to a package: yes (no behaviour change for the hub)
- Desktop: share the generic parts of the hub's main process (data folder, one copy, tray…) by moving them: yes
- Versions continue at 1.4 (local `1.4.0`, Android `versionName "1.<run>"`)

## Phases

- [x] 1 Understand the app (inventory, feature list)
- [x] 2 Questions asked
- [x] 3 Branch, scaffold, wiring, identity
- [x] 4 Shared first (page moves done; desktop moves are Phase 6)
- [x] 5 Page features, first version (listed below); Alarms and the tab badge are later
- [ ] 6 Hosts: desktop done (first version); Android left
- [ ] 7 Duplicate sweep
- [ ] 8 Gates, whole repository
- [ ] 9 Code review and fixes
- [ ] 10 Docs
- [ ] 11 Hand-over report

## Features (what it is — what it saves — what it needs from the host)

- [x] Page skeleton: tabs (`ff.tab`), bridge, host API (`bad6aad`)
- [x] Coin and dice + last-10 history, random timer, time's-up overlay: on the coin page (App.svelte: Space flips, Enter starts/pauses the timer) — `ff.coin`, `ff.dice`, `ff.call`, `ff.sound`, `ff.soundName`, `ff.timer3`, `ff.rnd`, `ff.hide`, `ff.auto`, `ff.autoOffV2`
- [x] Timers and presets: `components/timers/` — `ff.tactive`, `ff.tpresets`, `ff.tform`
- [x] Timer log, charts, categories: `components/log/` — `ff.fcats`, `ff.collapsed`, `ff.daynames`, `ff.histRange`, `ff.pieRange`
- [x] Settings page: `components/settings/` — no keys of its own (host-only rows come with the hosts)
- [x] Shared timer log + categories in `state/` (`timerLog`, `categories`, `logPrefs`: `ff.tlog`, `ff.tcats`, `ff.catsV2`–`V5`, `ff.lunchCat`, `ff.notes`, `ff.groupDay`); random timer writes its runs there; `TextSizeControl` moved to svelte-components
- Later (scope): alarms `ff.alarms`, ring when closed, bubble, widget, tray, keep awake, pop up on top, start setup, danger zone, updates

## Shared work

- [x] Desktop: generic main-process code moved from `packages/desktop` into `@agoldenhub/electron` (+ new `useHome`, `servePage`); timer main process in `apps/golden-timer/desktop` (data folder, page at `http://localhost:47813/`, ≤1.3 data import Windows + Linux)
- Later in `@agoldenhub/electron`, moved from the hub when the timer needs them: tray, danger zone, confirm dialogs; the timer's `HUBW` comes with its first call

## Open questions for the user

- Release: Android refuses an update with a lower `versionCode`; this repo's CI run number must exceed the timer repo's last one before the first release.

## Not verified / known gaps

- Android: toolchain in `nix/android` (docs/android-testing.md); timer APK builds; a full emulator run not yet seen to finish
- AppImage (timer, hub): built, run headless with a throwaway HOME (xvfb-run, `--ozone-platform=x11`, CDP): data moved and imported, kept across restarts, console clean. Windows `.exe`: builds; the Windows import is unit-tested only
- Android still skips `_app/` (AGP's `<dir>_*`), so `version.json` 404s there on focus (harmless)

Last gates: lint, typecheck, build (34), test (14), check-format, root tsc: green; seen in the AppImage: all three tabs. Phase 7 to do: find-duplicates lists 15 CSS rule copies (category dot, pill, chart box…) and the Display card
