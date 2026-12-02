# aGoldenFinder app build

Hand-over note for whoever continues (skill: `create-agolden-app`). It lists what is left. Keep it near 50 lines: delete detail when a step is done.

Branch: `app/golden-finder` · Base: `release/v2.1.0` · Worktree: `.worktrees/app-golden-finder` (inside the `agoldenimagefinder` checkout)
Source: `https://github.com/SirGoldenTaco/agoldenfinder-public` (clone outside the repository; not kept). Released 1.5.
Status: in progress · Working tree: clean after each commit

## Resume

1. In the worktree: `npm install`; `node .claude/skills/create-agolden-app/scripts/check-app.mjs golden-finder`; `git log --oneline -8`. Believe them over this note.
2. Continue at the first unticked line. Don't re-ask what Decisions answers.

## Decisions ("default" = nobody answered, recommended option taken)

- Base `release/v2.1.0` (user) · Helpers: yes (user) · Android: none this version, scaffold shell left as placeholder (user) · Look: the hub's (user)
- Keep saved data and ids (default): `agoldenfinder:opt`, `agoldenfinder:hist`, shell `ag-*` keys; desktop `ca.sirgoldentaco.agoldenfinder.public`, data `~/aGolden/aGoldenFinder/Settings`, `savedir.json` `{dir}` there; versions from 1.5
- Page loaded with `loadFile()` (file:// origin, as released) so `localStorage` is found
- Claude guess (`ai`): not in the public app; not ported. French words added (released app was English only)

## Phases

- [x] 1 Understand · [x] 2 Questions · [x] 3 Scaffold, wiring, identity · [x] 4 Shared first · [x] 6 Desktop host calls
- [ ] 5 Page features: Find tab (with helper: branch `app/golden-finder-find`, worktree `.worktrees/app-golden-finder-find`)
- [ ] 7 Duplicate sweep · [ ] 8 Gates, whole repo · [ ] 9 Review · [ ] 10 Docs (page README, state.md, host-bridge.md, desktop architecture.md done) · [ ] 11 Hand-over

## Features

- [x] match + addresses (pure, tested) · [x] settings (opt) · [x] history (off at first) · [x] shell: update line/card, display + tray, files folder, hub bar, danger zone, start setup
- [ ] Find: picture in (file, paste, drop, link), search run, results, save, auto-save, history entry

## Shared work (done)

- desktop-kit `appUpdate` / `githubHeaders` (from noise); page-parts `Updater` / `UpdateLine` / `UpdatesSettings` (from noise)
- desktop-kit `filesFolder` + page-parts `FilesFolderRow` (Where files are saved; new, from the released savedir.js)
- Debt seen: noise `components/hub/` duplicates page-parts `hubbar/`; noise and finder each have a small `state/host.svelte.ts`

## Not verified / known gaps

- Repo: `.config/git-hooks/pre-commit` is committed non-executable (100644), so the hook never runs; checks run by hand
- `npm install` sets the shared `core.hooksPath` to `.config/git-hooks`, which older-branch worktrees lack
- No link checker on this branch (`.claude/skills/update-docs` missing)
- Engines and fetching tested only against fakes; no real Electron run yet. DNS rebinding not covered by the address check

Last gates: 2026-12-02, 3472cb8: golden-finder lint/typecheck/test/build green; build/index.html 206 KB
