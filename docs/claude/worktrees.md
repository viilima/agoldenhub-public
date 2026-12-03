# One worktree per agent

Agents never share a checkout: two sessions editing one folder mix their changes into one diff, and each one's lint, tests and commits pick up the other's half-done work.

- **Each agent (session, subagent, workflow agent) works in its own git worktree on its own branch**, branched from the branch it is meant to land in. Worktrees sit in the repo's git-ignored `.worktrees/` folder, named after the branch with `/` turned into `-`: `.worktrees/<kind>-<topic>` on branch `<kind>/<topic>` (e.g. `app/golden-timer`, `test/e2e`). `wt switch -c <branch>` ([.config/wt.toml](../../.config/wt.toml)) puts them there and runs the setup below itself; by hand, from the repo root:

  ```sh
  git worktree add -b test/e2e .worktrees/test-e2e v2   # new branch from v2, in its own folder
  cd .worktrees/test-e2e && npm install                 # node_modules is per worktree
  git config core.hooksPath .githooks                   # hooks too
  ```

  Subagents started with the Agent tool get `isolation: "worktree"`. Run every command from the worktree's own folder; never `cd` back into another checkout.

- **Before you start, check that the folder is yours**: `git status` clean (or only your own changes) and `git worktree list` shows your branch there. Changes in it you didn't make mean another agent is working in it: stop, leave them alone, and move to a worktree of your own.
- **When the work is done** (format, lint, typecheck and tests pass, committed on the worktree's branch), suggest merging it back to the user, don't do it unasked. Say which branch goes into which, and give the commands to run:

  ```sh
  # from the repo root (the main checkout, on the branch it came from)
  git merge --no-ff test/e2e                # into the branch it came from
  git worktree remove .worktrees/test-e2e   # after the merge: the folder…
  git branch -d test/e2e                    # …and the branch
  ```

  If the target branch moved on meanwhile, merge it into the worktree's branch first and rerun the checks there, so the merge back is conflict-free.
