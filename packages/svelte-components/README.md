# @agoldenhub/svelte-components

Reusable Svelte 5 components (button, card, modal, confirm dialog, Claude key card, switch, segmented control, tabs, toast, text-size toast, pull-to-refresh, settings row, spinner, progress bar, name bar), the first-run start setup (`Walkthrough`, `SetupScreen`, `SetupCard`), the `PressToConfirm`, `ToastState` and `CheckButtonState` runes helpers and the aGolden themes (`theme.css`: Dark, Light, AMOLED).

## Use it from another workspace

Add `"@agoldenhub/svelte-components": "*"` to `dependencies`. Import the theme once, first, in the root layout, then the components:

```svelte
<!-- src/routes/+layout.svelte -->
<script lang="ts">
	import '@agoldenhub/svelte-components/theme.css';
	import '@agoldenhub/svelte-components/page.css'; // [hidden], .muted / .small / .bad, slim scrollbars, the start setup's wait
</script>
```

```svelte
<script lang="ts">
	import { Button, Switch } from '@agoldenhub/svelte-components';
	let on = $state(false);
</script>

<Switch bind:checked={on} label="Tell me about updates" />
<Button variant="gold" onclick={() => (on = !on)}>Toggle</Button>
```

There is no build step: `exports` point at the `.svelte` / `.ts` sources ([src/index.ts](src/index.ts)) and the consuming app's Svelte/Vite setup compiles them. The theme is chosen with `<html data-agtheme="dark|light|amoled">` ([apps/app-store/svelte-app](../../apps/app-store/svelte-app/docs/state.md) sets it).

Every component, its props and snippets, and the CSS variables: [docs/components.md](docs/components.md).

## What belongs here

Generic UI with no knowledge of aGoldenHub's data or hosts: no imports from `apps/*`, no `window.HUBW`, no app state. What an app does differently (its words, its steps, its storage key, a host call) is passed in as a prop or an option. Page code without markup comes from [@agoldenhub/page](../page/README.md), which this package may import (never the other way round). A component that needs the app list or a host call stays in [apps/app-store/svelte-app/src/lib/components](../../apps/app-store/svelte-app/src/lib/components/).

## Commands

| Command (from the repo root)                         | What                                                      |
| ---------------------------------------------------- | --------------------------------------------------------- |
| `npm run typecheck -w @agoldenhub/svelte-components` | `svelte-check`                                            |
| `npm run lint -w @agoldenhub/svelte-components`      | ESLint (with the Svelte rules)                            |
| `npm run test -w @agoldenhub/svelte-components`      | Vitest + Testing Library in jsdom; tests live in `tests/` |
