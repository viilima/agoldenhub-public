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
- Debt from this app (copies kept, both paths): ~~desktop `shell/window.ts` + `shell/start.ts` ≈ aGoldenNoise's~~ (done on shared/desktop-kit: the kit's `startApp`); ~~`core/savedir.ts` countFiles ≈ desktop-kit `shell/danger-home.ts` walk~~ (done: the kit's `countFiles`); page `state/host.svelte.ts` ≈ aGoldenNoise's; Android Danger/Updates/Vault/Net.java ≈ aGoldenNoise's (Gradle library module possible: toolchain exists, ask the user)
- Debt (not this branch): `page-parts` vs `svelte-components` (DangerZone, Setup, TrayRows twice), ~~`@agoldenhub/electron` vs `desktop-kit`~~ (done on shared/desktop-kit: electron removed), aGoldenNoise's own hub bar vs page-parts', ~~Android classes copied per app~~ (done: android-kit)

## Open questions for the user

- aGoldenHub's uninstall reads `<appData>/<App>/savedir.json`, but apps that moved to ~/aGolden keep it in `~/aGolden/<App>/Settings/`: fix the hub (packages/desktop/src/actions/calls.ts:194)? Changes the shipped hub.
- `.config/git-hooks/pre-commit` is not executable here, so the hook never runs (checks run by hand).
- Maybe later: desktop `core/savedir.ts` + `core/files.ts` are app-free, candidates for desktop-kit when a second app saves files.

## Not verified / known gaps

- Section titles come from the collectors in English (as released); the page frame is English + French

Last gates: 205781e, whole repo: lint, typecheck (33/33), tests 3154 passed (302 files); branch files Prettier-clean; build/index.html 245 KB. Desktop app started on this Linux PC and showed a real report. Android: debug APK builds, never run on a device.
