# Conventions

- **Tests** live in each workspace's `tests/` folder, mirroring the source path (`packages/desktop/src/core/status.ts` → `packages/desktop/tests/core/status.test.ts`), and run with Vitest: `npx turbo run test`. Pure logic is tested in Node; Svelte components in jsdom with Testing Library.
- **TypeScript** is strict everywhere: every tsconfig extends a preset from [packages/tsconfig](../../packages/tsconfig/README.md) (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`…). Node-resolved workspaces write relative imports with `.js`. Don't loosen a preset to make an error go away.
- **Lint**: each workspace has its own `eslint.config.js` built from [packages/eslint-config](../../packages/eslint-config/README.md); `npm run lint` must pass.
- **Barrels**: a folder with an `index.ts` is imported through it from outside; files inside it import each other directly.
- **Desktop layers**: `base → platform → core → actions → shell`; a folder imports only from layers below it, through their barrels; importing a file starts nothing. Full rules: [architecture.md](../../packages/desktop/docs/architecture.md#layer-rules).
- **Untrusted values**: everything from the other side of the host bridge, from disk or from GitHub is `unknown` until narrowed with the guards in `@agoldenhub/types` (or `argStr` / `argBool` in desktop call handlers).
- **Hosts decide, the page shows**: version comparison, the app list and anything touching the machine belong to the hosts; the page renders the `status` answer.
- **Generated folders**, never hand-edited: `apps/*/svelte-app/build`, `packages/desktop/{out,page}`, `packages/desktop-kit/out`, `apps/*/desktop/out`, `apps/*/{windows,linux-appimage}/{out,dist}`, `apps/*/windows/native`, `packages/types/dist`.
