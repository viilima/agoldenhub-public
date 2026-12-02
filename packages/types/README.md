# @agoldenhub/types

Generic, app-independent types and the small helpers that go with them: guards that narrow `unknown` values, version strings, timers. Plain TypeScript that runs unchanged in the page (browser), the Electron main process and Node.

## Use it from another workspace

Add `"@agoldenhub/types": "*"` to the workspace's `dependencies`, then import from the package root:

```ts
import { isRecord, tidyVersion, Timer } from '@agoldenhub/types';
```

The package exports compiled `dist/` (see `exports` in [package.json](package.json)), so it must be built before anything that imports it. Turbo does that (`"dependsOn": ["^build"]`, see [docs/monorepo.md](../../docs/monorepo.md)). `npm run dev` builds it once and does not watch it: after changing it, run `npm run build -w @agoldenhub/types`.

Consumers: [apps/app-store/svelte-app](../../apps/app-store/svelte-app/README.md) (bundled into the page) and [packages/desktop](../desktop/README.md) (a runtime dependency, packed into each desktop app's asar: see [packaging](../desktop/docs/packaging.md)). The Android app is Java and keeps its own copy of the few rules it needs.

## What is in it

| File                                 | Exports                                                                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| [src/guards.ts](src/guards.ts)       | `isRecord`, `isKeyOf`, `prop`, `errorMessage`, `errorCode`, `errorName`, `asString`, `asNumber`, `asBoolean`, `asStrings` |
| [src/versions.ts](src/versions.ts)   | `compareVersions`, `tidyVersion` (`"v1.2.0"` → `"1.2"`)                                                                   |
| [src/time.ts](src/time.ts)           | `sleep`, `Timer` (one pending timeout that `start` replaces)                                                              |
| [src/random.ts](src/random.ts)       | `cryptoRandom()`: a number in [0, 1) from `crypto.getRandomValues`                                                        |
| [src/globals.d.ts](src/globals.d.ts) | declares `setTimeout` / `clearTimeout` only                                                                               |

## Rules

- **Nothing app-specific.** A type belongs here only if any app could use it unchanged: no aGoldenHub names, fields or rules (no `HubInfo`, no catalog shapes, no "is this app updatable"). App-specific types live in the app that owns them; the aGoldenHub status contract and catalog types are in [apps/app-store/svelte-app/src/lib/contract](../../apps/app-store/svelte-app/src/lib/contract/) ([contract.md](../../apps/app-store/svelte-app/docs/contract.md)).
- Runtime code only as far as a type needs it: guards that narrow to a type, and small generic helpers (versions, timers).
- No DOM or Node types (`"types": []`, `lib: ES2023` in [tsconfig.json](tsconfig.json)): code here must run in every host. Anything that needs `window`, `fs` or Electron belongs in the app that has it.
- ESM with `.js` import specifiers (`module: nodenext`); `"sideEffects": false`, so importing does nothing.
- One barrel: [src/index.ts](src/index.ts) re-exports every file; add new files there.

## Commands

| Command (from the repo root)             | What                                   |
| ---------------------------------------- | -------------------------------------- |
| `npm run build -w @agoldenhub/types`     | `tsc` → `dist/` with `.d.ts`           |
| `npm run typecheck -w @agoldenhub/types` | `src/` and `tests/`                    |
| `npm run lint -w @agoldenhub/types`      | ESLint                                 |
| `npm run test -w @agoldenhub/types`      | Vitest in Node; tests live in `tests/` |
