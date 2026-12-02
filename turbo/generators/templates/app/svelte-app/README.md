# @agoldenhub/{{ name }}-svelte-app (apps/{{ name }}/svelte-app)

{{ title }}'s screen: a SvelteKit (Svelte 5) page built into one self-contained `build/index.html` ([vite.config.mjs](vite.config.mjs): static adapter, hash routing, everything inlined), the way [aGoldenHub's](../../app-store/svelte-app/README.md) is. The three shells next to it show this build: the desktop ones copy it into their `page/`, Android reads it as its assets.

| Command                                                         | What                                            |
| --------------------------------------------------------------- | ----------------------------------------------- |
| `npx turbo run dev --filter=@agoldenhub/{{ name }}-svelte-app`      | Vite dev server in a browser                    |
| `npx turbo run build --filter=@agoldenhub/{{ name }}-svelte-app`    | `build/`                                        |
| `npm run typecheck -w @agoldenhub/{{ name }}-svelte-app` / `lint`   | svelte-check, ESLint                            |

Generated, git-ignored: `build/`, `.svelte-kit/`.
