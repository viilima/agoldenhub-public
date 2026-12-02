# aGoldenSpecs app build

Hand-over note for whoever continues (skill: `create-agolden-app`). It lists what is left. Keep it near 50 lines: delete detail when a step is done.

Branch: `app/golden-specs` · Base: `release/v2.1.0` · Worktree: `.worktrees/app-golden-specs`
Source: `https://github.com/SirGoldenTaco/agoldenspecs-public` (clone it again outside the repository; not kept)
Status: done (keep this note until the branch is merged) · Working tree: clean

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

- [x] 1 Understand · [x] 2 Questions · [x] 3 Scaffold + wiring
- [x] 4 Shared first (below) · [x] 5 Page features · [x] 6 Hosts · [x] 7 Duplicates (debt below) · [x] 8 Gates · [x] 9 Review (all must/should fixed) · [x] 10 Docs · [x] 11 Hand-over

## Features (what it is — what it saves — host calls)

- [x] report (example feature: components/report/): scan, four levels, cards, maker links, Minimal + Copy, browser preview — `agoldenspecs:level` — `scan`, `info`
- [x] exports: Save as JPEG + TXT, Quick summary picture, open / show / share / folder, auto-save when the hardware changed — `autoSave`, `savedPrint` — `saveFile`, `openFile`, `showFile`, `shareFile`, `openFolder`
- [x] explain: ✨ Explain it with the user's Claude key — vault `agc.key` (old plain `localStorage['agc.key']` moved once) — `vaultGet/Set`, `httpPost`
- [x] save folder card: Where files are saved, Change…, Use the default — `savedir.json` (host) — `saveDir*`
- [x] frame: update line, tabs, Settings (Claude, Reports, Display + tray rows, save folder, hub bar card, Danger zone, Updates, Start setup), pull to check (Android) — `ag-*` — `updateCheck/Install`, `trayOpt`, `AGDanger`
- [x] desktop host: `apps/golden-specs/desktop` (merged 860c499; 87 tests; collector run on this Linux PC; Electron window not opened: first run would move the real ~/.config/aGoldenSpecs)
- [x] Android host (merged f231503; debug APK builds; never run on a device: emulator stayed offline): Java collector (root readings), save / SAF folder, share, vault, httpPost, updates, Danger

## Shared work

- [x] desktop-kit: httpPost, githubHeaders, updater moved from aGoldenNoise (c9d4f34)
- [x] page: hostKeyStore + hostTransport moved from aGoldenNoise (9a03786)
- [x] page-parts: SelfUpdates, UpdateLine, UpdatesSettings moved from aGoldenNoise (8418501)
- [x] android-kit: Danger, Updates, Vault, Net, Page shared by noise, specs, timer (4b86101)

## Resolved after the hand-over (user: fix all)

- Hub Files button reads ~/aGolden/<App>/Settings/savedir.json first (003f989)
- Shared: android-kit (Danger, Updates, Vault, Net, Page); electron folded into desktop-kit (startApp, countFiles, servePage); Danger zone, Start setup, tray switches, hub bar once in page-parts; page's Danger bridge kept, page-parts re-exports it; page's setup-wait and RollingBar removed
- Released behaviours fixed: Minimal picture maker lines, summary file name, Open the text after a summary; aGoldenNoise lookup works in a plain browser
- Pre-commit hook executable (9ad11de); the two workflows formatted; unused agoldenspecs worktree and branch removed
- Known: the hub's Android app doesn't build with the pinned toolchain (AGP 9.5.3 needs Gradle 9.6); aGoldenNoise's heavier tests can time out when the hook runs every workspace at once (pass alone)

## Not verified / known gaps

- Section titles come from the collectors in English (as released); the page frame is English + French

Last gates: 205781e, whole repo: lint, typecheck (33/33), tests 3154 passed (302 files); branch files Prettier-clean; build/index.html 245 KB. Desktop app started on this Linux PC and showed a real report. Android: debug APK builds, never run on a device.
