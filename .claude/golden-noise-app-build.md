# aGoldenNoise app build

Hand-over note for whoever continues (skill: `create-agolden-app`). It lists what is left. Keep it near 50 lines: delete detail when a step is done.

Branch: `app/golden-noise`
Base: `app/golden-timer` (rebased onto `d0ef27f`; user chose to build on the timer's shared work, so the timer merges first)
Worktree: `/home/vii/repos/agoldenhub-public.v2-golden-noise`
Source: `https://github.com/SirGoldenTaco/agoldennoise-public` (clone it again outside the repository; it is not kept)
Status: parity pass 2 done (2026-12-02); open items under Parity pass 2
Working tree: clean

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
- [x] 5 Page: every feature, Settings → aGoldenHub card / bar, the desktop window rows; 1553 tests repo-wide
- [x] 6 Desktop: hub main-process code shared as `@agoldenhub/desktop-kit` (10 moves, hub unchanged); `apps/golden-noise/desktop` answers every call; AppImage built and probed (scratch HOME). Android built, started in emulator
- [x] 7 Duplicate sweep · [x] 8 Gates · [x] 9 Review (2 fresh reviewers; all 🟡 and 🔵 fixed but one, below) · [x] 10 Docs · [x] 11 Hand-over

## Parity pass 2 (open items first)

- [x] Merge repair (tests' matchMedia stub, awaited ClaudeKey.save) · [x] shared afterPack (noise .exe ships app-files.json)
- [x] Pull down only checks (texts, 130 px, not on sliders) · [x] MP3 loop failure message · [x] holds applied at open · [x] Copy code fallback
- [x] Paraglide (packages/i18n, one message set; merged 1c75f76): Language card + setup screen in noise, hub; timer gets the card (62d23de); new key `ag-lang`. Sizes: noise index.html 279→311 KB (gzip 101→109), hub 384→404 KB
- [x] Desktop save: abandoned file closed once (4cde896; was EBADF in tests, possible wrong-fd close in the app)
- Left: tray/pop-up/Android strings English (released i18n-main.js not ported); hub's own screens, NameBar, DisplayCard words have no French yet; "asked once" language overlay for users past setup not built
- Open question: noise release workflow (.github builds only the hub)
- [x] desktop-kit, both apps (merged 90e3904): wait for a closing copy (single.ts), command-window warning (danger.ts, Windows), own-look pop-ups (platform/popup.ts; seen on Linux, Windows unverified)
- [x] Name bar (shared NameBar + CheckButtonState, moved from the hub), button feedback, Android Check hidden, version footer · AMOLED-on-Android: not done on purpose — the released theme script removes that class at start (apply(get())), so released phones aren't pure black either
- [ ] Ask user: noise release workflow (.github builds only the hub)
- Kept on purpose: code field keeps a valid typed code on blur; disabled controls while making; volume %; reduced-motion wave; one speaker edit open; 400 ms save debounce; history row (name button fills it)
- Android: no WebView save/restore state (configChanges reduce recreation); PackageInstaller instead of ACTION_VIEW (deliberate); http:// links open outside (kit allows http)

## Bugs found in the released app (fixed, for the report)

- Desktop: 13 (save cancel/race/leftovers, unchecked update + bare cmd.exe, http-post redirects, no IPC checks, file:// navigation, autostart escaping, vault writes, % paths) — see commit 6369870
- Hub (not changed): Windows Uninstall never removes its login item

- "Lock all" (speaker holds) unlocked everything
- Nudge's separate colour branch never ran (colour nudges like a slider, as released)

## Shared work

- [x] TrayRows shared; NameBar stays in the hub (bound to its own status and check button)
- Timer branch: builds on the same hub code; it should rebase on these moves rather than redo them

## Open questions for the user

- Release: Android refuses an update with a lower `versionCode`; this repo's CI run number must exceed the noise repo's last one.

## Not verified / known gaps

- No visual check yet: the only allowed browser tool (Browser DevTools MCP) isn't connected here
- Android: built (debug APK, nix/android toolchain) and run on an Android 14 emulator: start setup, Make tab and History render; saving a file, Claude lookup, vault and updates not tried on the device

Last gates: 2026-12-02, lint / typecheck / test (1553) / check-format all green; noise builds; build/index.html 268 KB + lamejs.js 169 KB; aGoldenNoise.AppImage 126 MB

## Left as known debt

- Hub download: only the first redirect is checked for https (moved unchanged; changing it changes the hub). SHA-256 still protects the file
- Hub, Windows: Uninstall never removes its login item (not changed: hub behaviour)
- Android twins (Danger, MainActivity bridge, update install) duplicated per app: no shared Gradle module yet
- code/actions.ts imports sound/actions.ts directly (a barrel import would cycle; written in the page README)
- hub/apps.ts imports the hub page's catalog.json (one list, read at build time) — flagged by the checker on purpose
