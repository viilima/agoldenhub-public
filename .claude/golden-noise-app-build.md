# aGoldenNoise app build

Hand-over note for whoever continues (skill: `create-agolden-app`). It lists what is left. Keep it near 50 lines: delete detail when a step is done.

Branch: `app/golden-noise`
Base: `app/golden-timer` (at `ea3e203`; user chose to build on the timer's shared work, so the timer merges first)
Worktree: `/home/vii/repos/agoldenhub-public.v2-golden-noise`
Source: `https://github.com/SirGoldenTaco/agoldennoise-public` (clone it again outside the repository; it is not kept)
Status: in progress
Working tree: clean; noise page tests pass (114)

## Resume

1. Go to the worktree, `git switch app/golden-noise`, `npm install`.
2. `node .claude/skills/create-agolden-app/scripts/check-app.mjs golden-noise` and `git log --oneline -8`: believe them over this note, then fix the note.
3. Continue at the first unticked line below. Don't re-ask what Decisions answers.

## Decisions (the user's answers; "default" = nobody answered, recommended option taken)

- Helpers (subagents): yes
- Scope of the first version: everything (incl. My speakers + Claude lookup, desktop extras)
- MP3: keep it, with lamejs (LGPL, its licence file and README credit come along)
- Base: on top of `app/golden-timer` (reuses `@agoldenhub/page`)
- Keep existing users' saved data and ids: default yes (`agn.s`, vault `agn.spkKey`; ids below)
- Look: default the hub's (system font, shared theme)
- Desktop: default share the hub's main-process parts by moving them (same answer the timer build got)
- Ids: Android `com.agolden.noise.public` (alias `agoldenpublic`, minSdk 26), desktop `ca.sirgoldentaco.agoldennoise.public`, data `~/aGolden/aGoldenNoise/Settings`; versions continue at 1.6

## Phases

- [x] 1 Understand the app (inventory, feature list)
- [x] 2 Questions asked
- [x] 3 Branch, scaffold, wiring, identity
- [ ] 4 Shared first (moves listed below)
- [ ] 5 Page features (listed below)
- [ ] 6 Hosts: desktop / Android
- [ ] 7 Duplicate sweep
- [ ] 8 Gates, whole repository
- [ ] 9 Code review and fixes
- [ ] 10 Docs
- [ ] 11 Hand-over report

## Features (what it is — what it saves — what it needs from the host)

- [x] Noise engine (DSP) — `src/lib/engine/`
- [ ] Sound settings (data, saved, model, state done; components left): colours, texture, sliders, steepness, character, randomize / nudge / reset, locks — `agn.s` `p`, `locks`, `color`, `tone` — page only
- [ ] Listen preview + volume + waveform (engine/preview.ts done; UI left) — `agn.s` `vol` — page only (Web Audio)
- [ ] Sound codes (`AGN1-…`) — model done and checked against the released app's code; field + paste-anywhere left
- [ ] History and favorites (saved, model, texts done; state + UI left) — `agn.s` `hist`, `histView` — page only
- [ ] Length, format, make the file (model + build done; lamejs, state, actions, UI left) (MP3 via lamejs / WAV), progress, cancel, show in folder — `agn.s` `hours`, `fmt` — host: save-begin/append/flush/end/cancel/show
- [ ] Keep bass safe (no speakers) (model `heard` done) — `agn.s` `safeBass` — page only
- [ ] My speakers (saved, limits, lookup reading done; state, actions, UI left), limits, Make it safe, per-setting locks — `agn.s` `spk`, `spkOn`, `spkKeep`, `spkLock` — page only
- [ ] Claude lookup + key — `agn.s` `spkModel`; key in host vault `agn.spkKey` — host: http-post, vault get/set
- [ ] Settings shell: theme, text size, start setup, danger zone, updates card, hub bar — `ag-*` keys — host: version, update check/install, danger

## Shared work

- [x] Moved by a helper: ConfirmDialog, toast, start setup, danger zone → svelte-components / page
- [x] Claude (key store + transport passed in), Updates and Display cards moved
- [ ] Not moved: TrayRows, NameBar (hub-bound; decide in Phase 6 with the desktop sharing)
- Timer branch: it builds on the same hub code; it should rebase on these moves rather than redo them

## Open questions for the user

- Release: Android refuses an update with a lower `versionCode`; this repo's CI run number must exceed the noise repo's last one.

## Not verified / known gaps

- Android: not built yet (check `java -version`, `gradle -v`, `$ANDROID_HOME`)

Last gates: none yet
