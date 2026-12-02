# <Title> app build

Hand-over note for whoever continues (skill: `create-agolden-app`). It lists what is left. Keep it near 50 lines: delete detail when a step is done.

Branch: `app/<name>`
Base: `<branch this started from>`
Worktree: `<path, or "the main checkout">`
Source: `<repo URL or "new app from an idea">` (clone it again outside the repository; it is not kept)
Status: in progress
Working tree: `<clean | what is uncommitted, and whether tests pass>`

## Resume

1. Go to the worktree, `git switch app/<name>`, `npm install`.
2. `node .claude/skills/create-agolden-app/scripts/check-app.mjs <name>` and `git log --oneline -8`: believe them over this note, then fix the note.
3. Continue at the first unticked line below. Don't re-ask what Decisions answers.

## Decisions (the user's answers; "default" = nobody answered, recommended option taken)

- Helpers (subagents): `<yes | no | default: no>`
- Scope of the first version: `<…>`
- Keep existing users' saved data and ids: `<…>`
- Look (own fonts/colours or the hub's): `<…>`
- `<any later decision, one line each>`

## Phases

- [ ] 1 Understand the app (inventory, feature list)
- [ ] 2 Questions asked
- [ ] 3 Branch, scaffold, wiring, identity
- [ ] 4 Shared first (moves listed below)
- [ ] 5 Page features (listed below)
- [ ] 6 Hosts: desktop / Android
- [ ] 7 Duplicate sweep
- [ ] 8 Gates, whole repository
- [ ] 9 Code review and fixes
- [ ] 10 Docs
- [ ] 11 Hand-over report

## Features (one line each: what it is — what it saves — what it needs from the host)

- [ ] `<feature>` — `<keys>` — `<host calls or "page only">`

## Shared work (moves into packages; copies left as debt, with both paths)

- [ ] `<what>` → `<package>`

## Open questions for the user

- `<plain-language question, and what is blocked on it>`

## Not verified / known gaps

- `<e.g. Android not built: no Gradle on this machine>`

Last gates: `<date, commit, result of lint / typecheck / test / build, size of build/index.html>`
