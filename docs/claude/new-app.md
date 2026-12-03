# Starting a new app

`turbo gen app` ([turbo/generators/config.ts](../../turbo/generators/config.ts), templates in `turbo/generators/templates/app/`) scaffolds `apps/<name>/{svelte-app,windows,linux-appimage,android}`, the same four workspaces `apps/app-store` has: a SvelteKit page (static adapter, hash routing, one inlined `index.html`, the `#lib/*` alias, `@agoldenhub/types`, `@agoldenhub/svelte-components` and `@agoldenhub/page` with the theme, its first paint and the shared `page.css`, Vitest with one component test) and three minimal shells that show its build (the desktop ones copy it into `page/`, Android reads it as its assets). Its third-party dependencies are written `"*"`: the root `package.json` holds every version ([monorepo.md → Dependency versions](../monorepo.md#dependency-versions)), so they never drift.

```sh
npx turbo gen app                                     # interactive: asks name, then product title
npx turbo gen app --args golden-notes aGoldenNotes    # non-interactive (use this as an agent): answers in prompt order
npx turbo run build typecheck lint --filter='./apps/golden-notes/*'   # check the new workspaces
npx agoldenhub-start golden-notes                     # see the window (this system's shell: -windows or -linux-appimage)
```

- `name`: kebab-case folder and package name (`@agoldenhub/<name>-svelte-app`, `-windows`, `-linux-appimage`, `-android`); the Java package and app id use it without dashes (`com.agolden.goldennotes`). `title`: product name for window, `.exe` and AppImage (default: PascalCase of `name`).
- It refuses an existing `apps/<name>/`, adds the page's `sync` to the root Vitest tasks (run, watch, coverage, bench) in `turbo.json` and its `vite.config.mjs` to the root `tsconfig.json`, then runs `npm install` to link the new workspaces (the `apps/*/*` workspace glob finds them) and prettier over them.
- Afterwards: add the new READMEs to the [doc index](doc-index.md), the package names to [commands.md](commands.md#package-names) and rows to the workspace table in [monorepo.md](../monorepo.md#workspaces-and-their-dependencies). The app's screen is `apps/<name>/svelte-app/src/lib/components/App.svelte`; `npx turbo run dev --filter=@agoldenhub/<name>-svelte-app` serves it in a browser.
- Changing what new apps get: edit the templates (Handlebars; helpers `{{flat name}}`, `{{ver "<package>"}}` → `*`, failing if the root `package.json` doesn't declare it) or the generator, then scaffold a throwaway app to check it and delete it.

Building a full app in the hub's style: the `create-agolden-app` skill ([.claude/skills/create-agolden-app/SKILL.md](../../.claude/skills/create-agolden-app/SKILL.md)).
