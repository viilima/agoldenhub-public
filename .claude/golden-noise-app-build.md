# aGoldenNoise app build

Hand-over note for whoever continues (skill: `create-agolden-app`). It lists what is left. Keep it near 50 lines: delete detail when a step is done.

Branch: `app/golden-noise`
Base: `app/golden-timer` (rebased onto `d0ef27f`; user chose to build on the timer's shared work, so the timer merges first)
Worktree: `/home/vii/repos/agoldenhub-public.v2-golden-noise`
Source: `https://github.com/SirGoldenTaco/agoldennoise-public` (clone it again outside the repository; it is not kept)
Status: in progress
Working tree: the --warn theme colour is staged, waiting for helper tests to land (the hook runs every test)

## Resume

1. Go to the worktree, `git switch app/golden-noise`, `npm install`, `npx turbo run build --filter=@agoldenhub/types && npx turbo run sync --filter='./apps/*/svelte-app'`.
2. `node .claude/skills/create-agolden-app/scripts/check-app.mjs golden-noise` and `git log --oneline -8`: believe them over this note, then fix the note.
3. Continue at the first unticked line below. Don't re-ask what Decisions answers.

## Decisions (the user's answers; "default" = nobody answered, recommended option taken)

- Helpers: yes · Scope: everything · MP3: keep (lamejs, separate file next to index.html, LGPL licence beside it)
- Base: on top of `app/golden-timer` · Look: default the hub's (system font, shared theme)
- Desktop: share the hub's main-process code by moving it into a shared package (user, asked again)
- Orange for "outside what's safe": add `--warn` to all themes (user)
- Keep saved data and ids: default yes (`agn.s`, `ag-*` keys, vault `agn.spkKey`); Android `com.agolden.noise.public` (alias `agoldenpublic`, minSdk 26), desktop `ca.sirgoldentaco.agoldennoise.public`, data `~/aGolden/aGoldenNoise/Settings`; versions from 1.6

## Phases

- [x] 1–3 Understand, questions, scaffold with identity
- [x] 4 Page moves (dialog, toast, setup, danger, Claude, Updates/Display cards, Back stack, language, update prefs)
- [ ] 5 Page: every feature written and committed; behaviour tests (helpers) left; aGoldenHub card / bar (Settings → aGoldenHub, bar off at first) not built yet
- [ ] 6 Desktop: extract hub main-process code to `@agoldenhub/desktop-kit` (2 moves done), then `apps/golden-noise/desktop` (calls in docs/host-bridge.md) — with helper; [x] Android built and started in the emulator
- [ ] 7 Duplicate sweep · [ ] 8 Gates · [ ] 9 Review · [ ] 10 Docs · [ ] 11 Hand-over

## Bugs found in the released app (fixed, for the report)

- "Lock all" (speaker holds) unlocked everything
- Nudge's separate colour branch never ran (colour nudges like a slider, as released)

## Shared work

- [ ] Not moved: hub TrayRows, NameBar (decide with the desktop extraction)
- Timer branch: builds on the same hub code; it should rebase on these moves rather than redo them

## Open questions for the user

- Release: Android refuses an update with a lower `versionCode`; this repo's CI run number must exceed the noise repo's last one.

## Not verified / known gaps

- No visual check yet: the only allowed browser tool (Browser DevTools MCP) isn't connected here
- Android: built (debug APK, nix/android toolchain) and run on an Android 14 emulator: start setup, Make tab and History render; saving a file, Claude lookup, vault and updates not tried on the device

Last gates: 2026-12-02, fdc1a7d, noise page lint/typecheck/test/build green, build/index.html 252 KB (+ lamejs.js 169 KB)
