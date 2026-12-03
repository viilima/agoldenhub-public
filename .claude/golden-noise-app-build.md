# aGoldenNoise app build

Hand-over note for whoever continues (skill: `create-agolden-app`). It lists what is left. Keep it near 50 lines.

Branch: `app/golden-noise` · Worktree: `.worktrees/app-golden-noise`
Base: `app/golden-timer` (timer merges first), plus `origin/v2.0.0` merged in up to `9e5fdea`
Source: `https://github.com/SirGoldenTaco/agoldennoise-public` (clone outside the repository; not kept)
Status: done (keep this note until the branch is merged) · Working tree: clean

## Resume

1. In the worktree: `npm install`, `npx turbo run build --filter=@agoldenhub/types && npx turbo run sync --filter='./apps/*/svelte-app'`.
2. `node .claude/skills/create-agolden-app/scripts/check-app.mjs golden-noise` and `git log --oneline -8`: believe them over this note.

## Decisions ("default" = nobody answered, recommended option taken)

- Helpers: yes · Scope: everything · MP3: keep (lamejs, separate file next to index.html, LGPL licence beside it)
- Base: on top of `app/golden-timer` · Look: the hub's (system font, shared theme) (default)
- Desktop: hub main-process code moved into a shared package (user) · `--warn` orange in all themes (user)
- Keep saved data and ids (default): `agn.s`, `ag-*` keys, vault `agn.spkKey`; Android `com.agolden.noise.public` (alias `agoldenpublic`, minSdk 26), desktop `ca.sirgoldentaco.agoldennoise.public`, data `~/aGolden/aGoldenNoise/Settings`; versions from 1.6

## Phases

- [x] 1–11 all done (page, desktop via `@agoldenhub/desktop-kit`, Android, sweep, gates, review, docs)

## Before merging

- `origin/v2.0.0` is ahead (`3f62880`) and `app/golden-timer` has 21 commits not here: merge the timer first, then merge its result here and rerun the gates

## Bugs found in the released app (fixed, for the report)

- Desktop: 13 (save cancel/race/leftovers, unchecked update + bare cmd.exe, http-post redirects, no IPC checks, file:// navigation, autostart escaping, vault writes, % paths) — commit 6369870
- "Lock all" (speaker holds) unlocked everything · Nudge's colour branch never ran (colour nudges like a slider, as released)

## Open questions for the user

- Release: Android refuses an update with a lower `versionCode`; this repo's CI run number must exceed the noise repo's last one.

## Not verified

- No visual check: the only allowed browser tool (Browser DevTools MCP) isn't connected here
- Android: debug APK built and run on an Android 14 emulator (setup, Make, History render); saving a file, Claude lookup, vault and updates not tried there

Last gates: 2026-12-02, check-format / lint / typecheck / test (2275) green; build/index.html 270 KB + lamejs.js 169 KB

## Known debt (checker LOOK AT lines with their reasons)

- Hub download: only the first redirect checked for https (moved unchanged); SHA-256 still protects the file
- Hub, Windows: Uninstall never removes its login item (hub behaviour, not changed)
- Android twins (Danger, MainActivity bridge, update install): now shared in packages/android-shared (refactor/android-shared)
- code/actions.ts imports sound/actions.ts directly (barrel would cycle) · hub/apps.ts reads the hub's catalog.json on purpose
- texts.ts files: one parity test, tests/components/texts.test.ts · data.ts barrels, listen/updates state, state/language.ts: field holders or re-exports, nothing to test
- lame.test.ts writes HTML from its own fixed string
