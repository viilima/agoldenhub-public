# aGoldenTimer app build

Hand-over note for whoever continues (skill: `create-agolden-app`). It lists what is left. Keep it near 50 lines.

Branch: `app/golden-timer` · Base: `v2.0.0` (origin; merged in up to `3f62880`)
Worktree: `/home/vii/repos/agoldenhub/.worktrees/app-golden-timer`
Source: `https://github.com/SirGoldenTaco/agoldentimer-public` (clone again outside the repository if needed)
Status: done (keep this note until the branch is merged) · Working tree: clean; whole-repository gates green

## Resume

1. Go to the worktree, `npm install`, `node .claude/skills/create-agolden-app/scripts/check-app.mjs golden-timer`, `git log --oneline -8`: believe them over this note, then fix the note.
2. Long turbo runs outlive a 2-minute shell cap here: run them detached and wait for a done file.
3. Continue at the first unticked line below. Don't re-ask what Decisions answers.

## Decisions (the user's answers; "default" = recommended option taken)

- Helpers (subagents): yes
- Keep existing users' saved data and ids: yes (`ff.*` keys; ids match catalog `flipfuse`); French coin words Face / Pile
- Look: the hub's (system font, shared theme); generic hub code and main-process code shared by moving it (no hub behaviour change)
- Updates left to aGoldenHub; hub bar and start setup kept; Android: all of the old Java ported
- Versions continue at 1.4 (local `1.4.0`, Android `versionName "1.<run>"`)
- Base merge: base's Vercel remote cache (CI, docs) won over the branch's `caching-for-turbo`; the branch's pre-commit hook won over base's

## Phases

- [x] 1–6 Understand, questions, scaffold, shared first, page features (all), hosts (desktop, Android)
- [x] 7 Duplicate sweep: `DisplayRows` into `@agoldenhub/page-parts` (hub + timer); timer `ChartBox`, `CategoryDot`
- [x] 8 Gates, whole repository (the page not looked at in a browser: no allowed browser tool connected)
- [x] 9 Code review (3 fresh agents: timer page, shared packages + hub page, PC side) and fixes; one review round
- [x] 10 Docs (no `update-docs` skill here: links in changed docs checked by script)
- [x] 11 Hand-over report

## Left as debt (say so in the report)

- Timer form fields (AlarmsCard, NewTimerCard, RandomPanel) keep their own compact input style; `TextInput` takes strings only. Moving them = widen `TextInput` to numbers + a look change
- Android Java copies between hub and timer (`Danger.java`, parts of `MainActivity.java`): now shared in packages/android-shared (refactor/android-shared)
- `copy-page.mjs` in both timer shells: alike by design
- check-app LOOK AT: words/presets files without a shape test; `CoinFace.svelte` has 7 fixed colours (the coin's metal); `@testing-library/user-event` is a dev dependency only (tests), not inlined

## Review findings left (reasons; say so in the report)

- Hub-only, older than this branch, not changed here (would change the hub): an empty desktop answer empties the app list and its cache (marked `test.fails` already); the Claude key is removed before the host confirms it kept it; `onProgress` takes host values unchecked; a stored text size outside the steps isn't clamped; the text size's reset is a click-only span (no keyboard)
- `single.ts` force-close without a name in the pid file: kept, so a copy started by an older version can still be closed
- `BAR_APPS` (hub bar) repeats the catalog's apps; `HUB_URL` owner SirGoldenTaco vs the hub's `viilima/<repo>` links: ask the user
- 🔵 left: random timer "+1 min" uncapped; a live log entry can be dropped after 2000 newer ones; IndexedDB connections not closed; a ringing random timer isn't kept over a reload; CSV cells starting with = + - @ not escaped (user's own text, clipboard only); `App.test.ts`: the timer log and alarms are read once per file

## Open questions for the user

- Release: Android refuses an update with a lower `versionCode`; this repo's CI run number must exceed the timer repo's last one before the first release.

## Not verified / known gaps

- The page in a browser (three themes, narrow window): not looked at this session
- Timer page tests: per-test timeout 15 s (cold re-imports after `vi.resetModules()` took 6–10 s under parallel runs)

- Android not tried on the emulator: widget, bubble, flash, watchdog, Dismiss from the notification; release APK (needs the signing key)
- Windows `.exe` builds; the Windows ≤1.3 import is unit-tested only. AppImage run headless with a throwaway HOME: OK
- Android skips `_app/` (AGP's `<dir>_*`), so `version.json` 404s there on focus (harmless)
