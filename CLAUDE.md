# aGoldenHub monorepo

aGoldenHub lists every aGolden app with its installed and newest version, and installs, updates, opens and uninstalls them. One SvelteKit page ([apps/app-store/svelte-app](apps/app-store/svelte-app/README.md)) runs inside two hosts: an Electron app for Windows and Linux ([packages/desktop](packages/desktop/README.md)) and an Android WebView app ([apps/app-store/android](apps/app-store/android/README.md)). Other aGolden apps live beside it in `apps/<name>/`. npm workspaces + Turborepo.

## Rules every agent follows

- **One worktree per agent.** Never edit a shared checkout. Work in `.worktrees/<kind>-<topic>` on branch `<kind>/<topic>`, branched from `origin/main` (`wt switch -c <branch>`). Subagents get `isolation: "worktree"`. If the folder has changes you didn't make, stop and move. When done, suggest a pull request; don't push or open it unasked. `main` changes only through pull requests with a passing **CI ok**. Details: [docs/claude/worktrees.md](docs/claude/worktrees.md).
- **Hooks**: in a fresh clone or worktree run `git config core.hooksPath .config/git-hooks` ([pre-commit](docs/monorepo.md#pre-commit-hook), [pre-push](docs/monorepo.md#pre-push-hook)).
- **One doc per topic.** When you change code, update the doc that owns that topic in the same change ([docs/claude/doc-index.md](docs/claude/doc-index.md) says which). Never copy a topic into a second file; link to it. A new topic gets a home and a line in the index.
- **Before committing**: `npm run format`, then `lint`, `typecheck`, `test`.
- **Turbo from the repo root** only (`npx turbo run <task> --filter=<package>`); never pass `--ui=tui`; run persistent tasks (`dev`, `start`, `vitest:watch`) in the background.
- **Strict TypeScript**: never loosen a preset to silence an error. Values from the host bridge, disk or GitHub are `unknown` until narrowed with the guards in `@agoldenhub/types`.
- **Hosts decide, the page shows**: version comparison, the app list and anything touching the machine belong to the hosts.
- **Don't hand-edit generated folders** (`build`, `out`, `dist`, `page`, `native`, `packages/types/dist`).

## Read when needed

| Topic                                                                 | File                                                             |
| --------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Which doc owns which topic                                            | [docs/claude/doc-index.md](docs/claude/doc-index.md)             |
| Root commands, `--filter`, `-w`, package names                        | [docs/claude/commands.md](docs/claude/commands.md)               |
| Running turbo as an agent (narrowing, quiet output, cache)            | [docs/claude/turbo.md](docs/claude/turbo.md)                     |
| Where new code goes                                                   | [docs/claude/where-code-goes.md](docs/claude/where-code-goes.md) |
| Conventions (tests, lint, barrels, desktop layers, generated folders) | [docs/claude/conventions.md](docs/claude/conventions.md)         |
| Starting a new app (`turbo gen app`)                                  | [docs/claude/new-app.md](docs/claude/new-app.md)                 |
| Worktree setup, pull requests, releases                               | [docs/claude/worktrees.md](docs/claude/worktrees.md)             |
| Workspaces, dependency versions, Vitest, caching, CI, git hooks       | [docs/monorepo.md](docs/monorepo.md)                             |
