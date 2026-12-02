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
- Look: the hub's (system font, shared theme); the app's fonts are not brought over
- Share generic hub page code by moving it to a package: yes (no behaviour change for the hub)
- Desktop: share the generic parts of the hub's main process (data folder, one copy, tray…) by moving them: yes
- Versions continue at 1.4 (local `1.4.0`, Android `versionName "1.<run>"`)

## Phases

- [x] 1 Understand the app (inventory, feature list)
- [x] 2 Questions asked
- [x] 3 Branch, scaffold, wiring, identity
- [x] 4 Shared first (page moves done; desktop moves are Phase 6)
- [ ] 5 Page features (listed below)
- [ ] 6 Hosts: desktop / Android
- [ ] 7 Duplicate sweep
- [ ] 8 Gates, whole repository
- [ ] 9 Code review and fixes
- [ ] 10 Docs
- [ ] 11 Hand-over report

## Features (what it is — what it saves — what it needs from the host)

- [x] Page skeleton: tabs (`ff.tab`), bridge, host API (`bad6aad`)
- [ ] Coin and dice + last-10 history: built and tested, not in App yet; left: use `clock` from `#lib/state`, `cryptoRandom` from `@agoldenhub/types`, Button `gold` for picked numbers, one `.label` rule (src/lib/styles/) — `ff.coin`, `ff.dice`, `ff.call`, `ff.sound`, `ff.soundName` — page only
- [ ] Random timer + time's-up engine `components/timesup/`: built and tested, not in App yet (render `<TimesUpOverlay />` once at the root, `<RandomPanel />` in the flip tab; Enter → `randomTimer.toggle()`, Space → coin `spaceKey`) — `ff.timer3`, `ff.rnd`, `ff.hide`, `ff.auto`, `ff.autoOffV2` — page only
- Coin ↔ random timer: coin calls prop `oncallwon(): 'started' | 'ready' | 'busy'`; App wires it to `randomTimer.answerCall()`
- [ ] Timers and presets (wave 2, after B; writes `ff.tlog`) — `ff.timer3`, `ff.tpresets`, `ff.tform`, `ff.tactive`, `ff.tcats`, `ff.catsV2`–`V5`, `ff.fcats`, `ff.lunchCat`, `ff.notes` — page only
- [ ] Timer log and chart (wave 3) — `ff.tlog`, `ff.groupDay`, `ff.histRange`, `ff.pieRange`, `ff.collapsed`, `ff.daynames` — page only
- [ ] Settings (wave 3) — `ff.flash`, `ff.asound*`, `ff.avol`, `ff.awake`, `ff.tab`, `ff.d.*` — theme, text size
- Later (scope): alarms `ff.alarms`, ring when closed, bubble, widget, tray, keep awake, pop up on top, start setup, danger zone, updates

## Shared work

- [ ] Desktop (Phase 6, user said share): data folder `~/aGolden/aGoldenTimer/Settings` (+ move from `%APPDATA%`/`~/.config`), one copy, page served at `http://localhost:47813/` (or `page-host.txt`) so old `localStorage` is found, `backgroundThrottling: false`, ≤1.3 migration (old `oldhome.js`)
- Timer hosts reuse the hub's bridge names `HUBW` / `HUBA` (one shared preload)

## Open questions for the user

- French coin words by the helper: Face / Pile, "Pile ou face": confirm

- Release: Android refuses an update with a lower `versionCode`; this repo's CI run number must exceed the timer repo's last one before the first release.

## Not verified / known gaps

- Pre-commit hook runs `npx vitest run` without `svelte-kit sync`: after `npm install` it fails with `$app/tsconfig` not found until `npx turbo run sync --filter='./apps/*/svelte-app'` (report it; not changed)

- Android: toolchain in `nix/android` (docs/android-testing.md); timer APK builds; a full emulator run not yet seen to finish

Last gates: none yet
