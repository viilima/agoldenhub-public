# Working with helpers (subagents)

Only after the user said yes (Phase 2), and only if this environment can start them. Start them the way the environment's own instructions say (they may require a particular tool or layout for subagents); if there is no way to start one, tell the user in a sentence and do the work in the same order yourself.

Helpers make the build faster, not better by themselves. Each one knows only what its brief says, cannot see what the others write, and reports success in the same confident voice whether or not it succeeded. So the lead (you) keeps three jobs: laying the foundation alone, owning every shared file, and checking everything that comes back.

## Contents

- [What the lead does first, alone](#what-the-lead-does-first-alone)
- [How to split](#how-to-split)
- [The brief](#the-brief)
- [When a helper comes back](#when-a-helper-comes-back)
- [The review helper](#the-review-helper)
- [Resuming](#resuming)

## What the lead does first, alone

Phases 0 to 4, and the first feature of Phase 5:

- the branch, the scaffold, the wiring, the progress file;
- every move of code into a package the app needs (helpers editing shared packages at the same time is how the hub gets broken);
- the page's skeleton: layout, root component, `state/` with its barrel, `app.d.ts`, the host transport;
- **one complete feature**, with data, logic, state, components and tests, committed. It is the example every brief points at; "like `components/coin/`" says more than any description.

## How to split

- **By feature folder.** One helper owns `src/lib/components/<feature>/` and `tests/components/<feature>/` and nothing else. Two to four at a time; more than that and checking their work costs more than they save.
- **Hosts** are separate jobs once the page's calls are written down in `docs/host-bridge.md`: one helper for the desktop main process, one for Android. They implement the documented calls; they don't invent new ones.
- **Files only the lead edits**: every `package.json`, `turbo.json`, anything under `packages/`, `state/index.ts` and other barrels, `app.d.ts`, `host.ts`, `contract/`, the docs index, and the progress file. A helper that needs something there says so in its report and the lead adds it.
- **Helpers don't commit.** A commit on this branch means "the lead checked this", and a commit made while another helper's feature is half-written captures (or trips over) that half. They work in the same tree on separate paths; the lead commits each feature after checking it.
- Features that depend on each other (the log needs the timers' saved shape) run one after the other, or the lead writes the shared shape first.

## The brief

A helper starts from zero. Give it, in this order:

```
Goal: build the "<feature>" feature of the <Title> app's page: <what the user sees and can do, 2-4 lines>.
Repository rules: read CLAUDE.md (and the docs/claude/ files it points to). Working branch: app/<name> (already checked out; do not switch, commit or push).
Follow: .claude/skills/create-agolden-app/references/page-architecture.md, and the finished example
  apps/<name>/svelte-app/src/lib/components/<example>/ with its tests.
You own (create and edit only these): apps/<name>/svelte-app/src/lib/components/<feature>/**,
  apps/<name>/svelte-app/tests/components/<feature>/**
Use, don't rewrite: <the shared pieces it needs: storage helpers, Button, Modal, Timer, the call transport…>
Saved data: <keys and shapes, old shapes to accept>
Source to port from (read only, do not run): <path to the split blocks, which files, which keys/ids to look for>
Done means: tests for model, saved data, state and behaviour exist and pass:
  npx turbo run lint typecheck test --filter=@agoldenhub/<name>-svelte-app --output-logs=errors-only
Do not: add dependencies; edit package.json, packages/**, barrels, app.d.ts; use any / @ts-ignore / eslint-disable;
  hard-code colours or user-visible words outside texts.ts.
Report back: files written; the exact output of the command above; anything you needed outside your folders;
  anything in the source that looked like a bug; anything you did not finish.
```

Give the facts you established (keys, shapes, which shared pieces exist), not conclusions you want confirmed. If you cannot fill in "what the user sees" and "saved data", the feature is not understood well enough to hand over yet.

## When a helper comes back

Its report is a claim; the repository is the evidence.

1. Read the diff of its folders (`git status --short`, `git diff`), all of it for the first feature each helper delivers.
2. Check it stayed inside its paths.
3. Run the gate yourself; don't take the pasted output for it.
4. Run `find-duplicates.mjs --app <name>`: helpers working side by side are the likeliest source of copies (two of them will each write a `formatDuration`). Merge copies into one place before ticking either feature.
5. Wire the feature in (barrel, root component, `app.d.ts`), run `check-app.mjs`, tick it in the progress file, commit.

If the work is not right, send the same helper a short, specific correction; it still has its context. Don't quietly redo it yourself and don't accept it because redoing is tedious.

## The review helper

For Phase 9, a fresh helper that has seen none of the building is worth more than a second look by the author. Give it the list of changed files, the review skill, and the house rules; do not tell it what you think of the code:

```
Review these files using .claude/skills/typescript-code-review/SKILL.md: <output of the git diff --name-only command>
Context: read CLAUDE.md and docs/claude/conventions.md; its conventions override the skill where they differ (the skill's React/Express sections
  and its references/ files do not apply here). Read-only: change nothing.
Return the skill's report format, every finding with file:line, why it matters, and the fix.
```

Then you fix the findings (or hand each feature's findings to the helper that owns it), and you run the gates.

## Resuming

The progress file marks a feature handed to a helper as `(with helper)`. An agent that resumes has no helpers: for each such line it checks whether the feature's files and tests exist and pass; if so it reviews and ticks it, if not it treats the feature as open. Ask the user again before starting new helpers; the earlier yes was for that session's cost.
