# One worktree per agent

Agents never share a checkout: two sessions editing one folder mix their changes into one diff, and each one's lint, tests and commits pick up the other's half-done work.

- **Each agent (session, subagent, workflow agent) works in its own git worktree on its own branch**, branched from the branch it is meant to land in. Worktrees sit in the repo's git-ignored `.worktrees/` folder, named after the branch with `/` turned into `-`: `.worktrees/<kind>-<topic>` on branch `<kind>/<topic>` (e.g. `app/golden-timer`, `test/e2e`). `wt switch -c <branch>` ([.config/wt.toml](../../.config/wt.toml)) puts them there and runs the setup below itself; by hand, from the repo root:

  ```sh
  git worktree add -b test/e2e .worktrees/test-e2e origin/main   # from the branch it lands in: main (packaging.md#releases)
  cd .worktrees/test-e2e && npm install                 # node_modules is per worktree
  git config core.hooksPath .config/git-hooks            # hooks too: pre-commit and pre-push
  ```

  Subagents started with the Agent tool get `isolation: "worktree"`. Run every command from the worktree's own folder; never `cd` back into another checkout.

- **Before you start, check that the folder is yours**: `git status` clean (or only your own changes) and `git worktree list` shows your branch there. Changes in it you didn't make mean another agent is working in it: stop, leave them alone, and move to a worktree of your own.
- **When the work is done** (format, lint, typecheck and tests pass, committed on the worktree's branch), suggest a pull request to the user, don't push or open it unasked. `main` changes only through pull requests with a passing **CI ok** (the ruleset and the pre-push hook refuse a direct push), so give the commands:

  ```sh
  git push -u origin test/e2e                                   # the pre-push hook checks format, lint, types, tests
  gh pr create --base main --head test/e2e --fill               # CI runs on it; merge once "CI ok" passes
  git worktree remove .worktrees/test-e2e && git branch -d test/e2e   # after the merge
  ```

  If `main` moved on meanwhile, merge it into the worktree's branch first and rerun the checks there, so the pull request is conflict-free. Releasing is separate: [packaging.md → Releases](../../packages/desktop/docs/packaging.md#releases).
