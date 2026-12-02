# aGoldenSpecs app build

Hand-over note for whoever continues (skill: `create-agolden-app`). It lists what is left. Keep it near 50 lines: delete detail when a step is done.

Branch: `app/golden-specs` · Base: `release/v2.1.0` · Worktree: `.worktrees/app-golden-specs`
Source: `https://github.com/SirGoldenTaco/agoldenspecs-public` (clone it again outside the repository; not kept)
Status: in progress · Working tree: clean

## Resume

1. In the worktree: `npm install`; `node .claude/skills/create-agolden-app/scripts/check-app.mjs golden-specs`; `git log --oneline -8`: believe them over this note.
2. Continue at the first unticked line. Don't re-ask what Decisions answers.

## Decisions ("default" = nobody answered, recommended option taken)

- Base `release/v2.1.0` (user) · Helpers: yes (user) · Scope: everything, Android collector included (user)
- PC hardware reading: keep `systeminformation` (user), declared once in the root package.json, used only by `apps/golden-specs/desktop`
- Keep ids and saved data (default): Android `com.agolden.specs.public` (alias `agoldenpublic`, minSdk 29), desktop `ca.sirgoldentaco.agoldenspecs.public`, data `~/aGolden/aGoldenSpecs/{Settings,Files}`, `savedir.json`, vault `agc.key`, page keys `agoldenspecs:level|autoSave|savedPrint`, `ag-*`; versions from 1.6
- Look: the hub's theme (default); the saved JPEG / summary pictures keep the released gold look (they are output)
- Stack: page on `@agoldenhub/page` + `page-parts` + `svelte-components` (as aGoldenTimer); desktop on `desktop-kit` (as the hub and aGoldenNoise)

## Phases

- [x] 1 Understand · [x] 2 Questions · [ ] 3 Scaffold + wiring (desktop workspace waits for its helper)
- [ ] 4 Shared first (below) · [ ] 5 Page features · [ ] 6 Hosts · [ ] 7 Duplicates · [ ] 8 Gates · [ ] 9 Review · [ ] 10 Docs · [ ] 11 Hand-over

## Features (what it is — what it saves — host calls)

- [x] report (example feature: components/report/): scan, four levels, cards, maker links, Minimal + Copy, browser preview — `agoldenspecs:level` — `scan`, `info`
- [ ] exports: Save as JPEG + TXT, Quick summary picture, open / show / share / folder, auto-save when the hardware changed — `autoSave`, `savedPrint` — `saveFile`, `openFile`, `showFile`, `shareFile`, `openFolder`
- [ ] explain: ✨ Explain it with the user's Claude key — vault `agc.key` (old plain `localStorage['agc.key']` moved once) — `vaultGet/Set`, `httpPost`
- [ ] save folder card: Where files are saved, Change…, Use the default — `savedir.json` (host) — `saveDir*`
- [ ] frame: update line, tabs, Settings (Claude, Reports, Display + tray rows, save folder, hub bar card, Danger zone, Updates, Start setup), pull to check (Android) — `ag-*` — `updateCheck/Install`, `trayOpt`, `AGDanger`
- [ ] desktop host: `apps/golden-specs/desktop` (collector on systeminformation, save, save folder, vault, httpPost, updates) — skeleton parked, see helper B
- [ ] Android host (helper done, branch app/golden-specs-android d425564: debug APK builds, never run on a device; review + merge): Java collector (root readings), save / SAF folder, share, vault, httpPost, updates, Danger

## Shared work

- [x] desktop-kit: httpPost, githubHeaders, updater moved from aGoldenNoise (c9d4f34)
- [x] page: hostKeyStore + hostTransport moved from aGoldenNoise (9a03786)
- [ ] page-parts: self-update line + card — helper on branch app/golden-specs-updates (review, then merge in)
- Debt (not this branch): `page-parts` vs `svelte-components` (DangerZone, Setup, TrayRows twice), `@agoldenhub/electron` vs `desktop-kit`, aGoldenNoise's own hub bar vs page-parts', Android classes copied per app (Danger, Vault, Updates)

## Not verified / known gaps

- Section titles come from the collectors in English (as released); the page frame is English + French

Helper branches to review and merge into app/golden-specs: app/golden-specs-android, app/golden-specs-desktop, app/golden-specs-updates (each its own worktree in .worktrees/).
Next for the lead: review/merge helper branches; brief helpers for exports, explain, save-folder card; then the frame.
Open for host-bridge.md (from the Android helper): `moved` is a count; no error code for a failed scan (rejects with the message). Android dropped the FileProvider (updates install via PackageInstaller).

Last gates: 9a03786, page + all dependents lint/typecheck/test green
