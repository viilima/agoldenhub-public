# @agoldenhub/eslint-config

The lint rules every workspace shares ([index.js](index.js)). Each workspace has its own `eslint.config.js` that spreads these and adds its globals and ignores; `npm run lint` runs ESLint per workspace through turbo.

## Exports

| Export                                        | What                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `base(tsconfigRootDir, allowDefaultProject?)` | `@eslint/js` recommended + `typescript-eslint` `strictTypeChecked` (type-aware through the project service). `eslint-plugin-turbo` recommended (`turbo/no-undeclared-env-vars`). `*.cjs`, `*.mjs`, `*.js` files get Node globals and no type checking. `allowDefaultProject` lists extra files outside every tsconfig that should still be type-checked (root `*.config.ts` always are). |
| `svelte()`                                    | `eslint-plugin-svelte` recommended for `.svelte` and `.svelte.ts`, with browser globals and the TypeScript parser                                                                                                                                                                                                                                                                        |
| `globals`, `ts`                               | re-exports of `globals` and `typescript-eslint`, so workspaces don't depend on them directly                                                                                                                                                                                                                                                                                             |

## House rules on top of the presets

- Plain strings use single quotes; a backtick string must contain `${…}`; `+` string joins become templates (`quotes`, `prefer-template`, `no-useless-concat`, a `no-restricted-syntax` rule).
- Empty `catch {}` is allowed (best-effort cleanup is common in the hosts); other empty blocks are not.
- `@typescript-eslint/no-dynamic-delete` is off: settings and status tables are dictionaries keyed by app key.
- Numbers are allowed in template expressions.
- Every env var the code reads must be declared in [turbo.json](../../turbo.json) (`env`, `passThroughEnv` or `globalEnv`), or the cache would ignore it (`turbo/no-undeclared-env-vars`).

## A workspace config

```js
// apps/app-store/svelte-app/eslint.config.js
import { base, globals, svelte, ts } from '@agoldenhub/eslint-config';

export default ts.config(
	{ ignores: ['build/', '.svelte-kit/'] },
	...base(import.meta.dirname, ['*.mjs']),
	...svelte(),
	{ files: ['src/**'], languageOptions: { globals: globals.browser } }
);
```

Ignore the workspace's build output there. A rule every workspace should follow goes in [index.js](index.js); a rule for one workspace goes in its own `eslint.config.js`.
