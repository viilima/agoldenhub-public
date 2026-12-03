# Running turbo as an agent

- Run turbo through `npx turbo …` from the repo root, never `cd` into a workspace first: turbo resolves `--filter` and the task graph from the root.
- Narrow first: `--filter=<package>` for one workspace, `--affected` for everything changed since `main`. A full `npm run test` / `lint` rebuilds nothing that is cached, but its log is long.
- Keep output short: `--output-logs=errors-only` prints only failing tasks; `--log-order=grouped` stops parallel logs interleaving.
- `--ui=stream` is the default outside a TTY; never pass `--ui=tui` (needs a terminal). Persistent tasks (`dev`, `start`, `vitest:watch`) never exit: run them in the background or not at all.
- Look before running: `npx turbo ls` lists workspaces, `npx turbo ls <package>` shows its tasks and dependencies, `npx turbo run <task> --filter=<package> --dry=json` shows what would run and which cache hits.
- A cache hit replays the old log (`cache hit, replaying logs`). If a result looks stale, rerun with `--force`, then check `turbo.json` inputs/`env` ([monorepo.md](../monorepo.md#caching)).

Root commands and package names: [commands.md](commands.md).
