# aGoldenFinder app build

Hand-over note (skill: `create-agolden-app`). Keep it until the branch is merged.

Branch: `app/golden-finder` · Base: `release/v2.1.0` · Worktree: `.worktrees/app-golden-finder` (inside the `agoldenimagefinder` checkout)
Source: `https://github.com/SirGoldenTaco/agoldenfinder-public` (released 1.5; not kept in the repo)
Status: done, not merged · Working tree: clean

## Decisions

- Base `release/v2.1.0`, helpers yes, Windows + Linux only (Android shell left as a placeholder), the hub's look (user)
- Kept (default): saved keys `agoldenfinder:opt`, `agoldenfinder:hist` and the shared `ag-*`; app id `ca.sirgoldentaco.agoldenfinder.public`; data `~/aGolden/aGoldenFinder/Settings`; `savedir.json`; version 1.5.0; page loaded from `file://`
- Not ported: the Claude guess (not in the public app), the debug log. French added

## Phases

- [x] 1–11 (page, desktop, shared moves, sweep, gates, two review rounds with fixes, docs)

## Shared work (done)

- desktop-kit: `appUpdate`, `githubHeaders`, `appWindow` (from aGoldenNoise), `filesFolder` (new); page-parts: `Updater`, `UpdateLine`, `UpdatesSettings` (from aGoldenNoise), `FilesFolderRow` (new)

## Left / debt

- `.row` and `p.hint` written in both aGoldenNoise's and aGoldenFinder's page CSS (moving them into page.css would change the hub's and the timer's look)
- aGoldenNoise's `components/hub/` repeats page-parts `hubbar/`; small `state/host.svelte.ts` in both apps
- Native questions from the kit (files move, Danger zone) are English only
- Name lookup before each request does not pin the address (another dependency would be needed)
- GitHub token in `update-config.json` is packed into every app (repo-wide decision)

## Not verified

- No real search run against the engines; engines, fetching and saving tested only against fakes
- Linux shell started twice for 12–15 s with a throwaway HOME: folders made, no page errors, no CSP violations; nothing looked at on screen
- Windows not built or run; no AppImage / .exe packaged
- Repo: `.config/git-hooks/pre-commit` is non-executable on `release/v2.1.0` (hook never runs); two workflow files there fail `check-format`

Last gates: 2026-12-02, whole repo lint / typecheck / test green at 1a06b15 (3343 tests); golden-finder workspaces green at 5f84eab; build/index.html 262 KB
