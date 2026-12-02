# aGoldenFinder app build

Hand-over note for whoever continues (skill: `create-agolden-app`). It lists what is left. Keep it near 50 lines: delete detail when a step is done.

Branch: `app/golden-finder` · Base: `release/v2.1.0` · Worktree: `.worktrees/app-golden-finder` (inside the `agoldenimagefinder` checkout)
Source: `https://github.com/SirGoldenTaco/agoldenfinder-public` (clone outside the repository; not kept). Released 1.5.
Status: in progress · Working tree: scaffold + wiring uncommitted

## Resume

1. In the worktree: `npm install`; `node .claude/skills/create-agolden-app/scripts/check-app.mjs golden-finder`; `git log --oneline -8`. Believe them over this note.
2. Continue at the first unticked line. Don't re-ask what Decisions answers.

## Decisions ("default" = nobody answered, recommended option taken)

- Base `release/v2.1.0` (user) · Helpers: yes (user) · Android: none this version, scaffold shell left as placeholder (user) · Look: the hub's (user)
- Keep saved data and ids (default): `agoldenfinder:opt`, `agoldenfinder:hist`, shell `ag-*` keys; desktop `ca.sirgoldentaco.agoldenfinder.public`, data `~/aGolden/aGoldenFinder/Settings`, `savedir.json` `{dir}` there; versions from 1.5
- Page loaded with `loadFile()` (file:// origin, as released) so `localStorage` is found
- Claude guess (`ai`): not in the public app; not ported

## Phases

- [x] 1 Understand · [x] 2 Questions
- [ ] 3 Scaffold, wiring, identity, `apps/golden-finder/desktop` workspace (like golden-noise's)
- [ ] 4 Shared first (below)
- [ ] 5 Page features (below)
- [ ] 6 Desktop host calls (grab, engines, save, clipboard, open)
- [ ] 7 Duplicate sweep · [ ] 8 Gates · [ ] 9 Review · [ ] 10 Docs · [ ] 11 Hand-over

## Features (what — saves — host)

- [ ] match: fingerprint (16×16 difference hash, flip, crop window), relate, enlarged check — none — page only
- [ ] addresses: looksImage, skipped, upgrades (site full-size rules), pageImages — none — page only
- [ ] picture in: file, paste, drop, link (link opens through `grab`) — none — `grab`, `clip`
- [ ] search run: engines (by link, then by picture), queue, pump, check pictures, read pages, finish — none — `engineSearch`, `engineShow`, `engineClose`, `grab`
- [ ] results: best card, list, sort, look, Save / Open / Link — `opt.sort` — `saveUrl`, `saveData`, `showPath`, `openUrl`, `copyText`
- [ ] settings: engines (all off), how to look, depth — `agoldenfinder:opt` — none
- [ ] history (off): last 25, delete on turn-off — `agoldenfinder:hist` — none
- [ ] shell: update line/card, display + tray, where files are saved, hub card/bar, danger zone, start setup

## Shared work

- [ ] noise page `components/updates/` → `@agoldenhub/page-parts` (app name and call passed in)
- [ ] noise desktop `actions/update.ts` + `core/github.ts` → `@agoldenhub/desktop-kit`
- [ ] "Where files are saved" (`savedir.json`, Change… / Use the default / move files) → desktop-kit + page-parts (new, generic)
- Debt seen: noise `components/hub/` duplicates page-parts `hubbar/` (not this app's to fix)

## Not verified / known gaps

- Search engines' pages change; only a real run shows they still answer.

Last gates: —
