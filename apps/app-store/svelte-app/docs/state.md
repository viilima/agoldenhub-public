# Page state

Shared state is Svelte 5 runes in plain modules, not stores. Each module in [src/lib/state/](../src/lib/state/) defines a class whose fields are `$state` / `$derived`, and exports one instance. Components import the instance from the barrel and read its fields directly; reading a field inside markup, `$derived` or `$effect` subscribes to it.

```svelte
<script lang="ts">
	import { hub, tabs } from '#lib/state/index.js';
	const count = $derived(hub.updatable.length);
</script>

<div hidden={tabs.current !== 'apps'}>{count} updates</div>
```

## Modules

| Module                                                                                                                                                              | Export(s)                                                         | Holds                                                                                                                                                                                                                                                                                                                                                                                                                                        | Persisted (`localStorage`) |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| [hub.svelte.ts](../src/lib/state/hub.svelte.ts)                                                                                                                     | `hub`                                                             | The last `status` answer (`status`, `apps`), `error`, `hasList`, view / search / open tile, and per-app UI maps keyed by app key (`progress`, `installing`, `starting`, `whatsNew`, `pressed`, `adminSwitch`). Derived: `listedApps`, `launcherApps`, `updatable`, `checkedText`, `version`, `versionLine`.                                                                                                                                  | `hub.view`                 |
| [hub-overlays.svelte.ts](../src/lib/state/hub-overlays.svelte.ts)                                                                                                   | `toast()`, `toastState`, `checkScreen`, `checkButton`, `overlays` | What shows over the page: the toast (a `ToastState` from [@agoldenhub/svelte-components](../../../../packages/svelte-components/docs/components.md#logic); while the check screen is open its messages go there), the "Checking for updates" screen and its progress bar, the name-bar check button (a `CheckButtonState` from the same package), the administrator question (`overlays.askAdmin(app)` → `Promise<boolean>`), the update log | none                       |
| [tabs.svelte.ts](../src/lib/state/tabs.svelte.ts)                                                                                                                   | `tabs`                                                            | `current: 'apps' \| 'set'`; both tabs stay mounted, the other is hidden                                                                                                                                                                                                                                                                                                                                                                      | none                       |
| [theme.svelte.ts](../../../../packages/page/src/theme.svelte.ts) (@agoldenhub/page, re-exported here)                                                               | `theme`                                                           | `current` theme; `set(name)` saves it, writes `data-agtheme` on `<html>` and tells Android's bars (`agAndroid.theme`); until one is saved it follows the system's light / dark while running                                                                                                                                                                                                                                                 | `agolden-theme`            |
| [textsize.svelte.ts](../../../../packages/page/src/textsize.svelte.ts) (@agoldenhub/page, re-exported here)                                                         | `textSize`                                                        | page zoom in fixed steps; `apply()` sets CSS `zoom` and `--text-zoom`; `listen()` handles Ctrl +/−/0 and Ctrl+wheel                                                                                                                                                                                                                                                                                                                          | `agolden-textsize`         |
| [language.ts](../../../../packages/page/src/language.ts), [updates.svelte.ts](../../../../packages/page/src/updates.svelte.ts) (@agoldenhub/page, re-exported here) | `isFrench`, `updates`                                             | page language flag; `updates.installNow` ("Install right away when I press Check for updates"; the hub doesn't use `updates.checkOnOpen`)                                                                                                                                                                                                                                                                                                    | `ag-upd-now`               |

[index.ts](../src/lib/state/index.ts) re-exports them; import from there.

## Who writes the hub state

Components read `hub`; the functions in [components/hub/](../src/lib/components/hub/) change it, so host calls and state updates stay in one place:

- `loadStatus({ askGitHub })` ([actions.ts](../src/lib/components/hub/actions.ts)) calls `status`, parses it ([contract.md](contract.md)), then `hub.receive(info)` and saves it as `hub.last`.
- `prepareHub()` ([start.ts](../src/lib/components/hub/start.ts)) shows `hub.last` before the first render; `runHub()` starts the first load and the 12 s running-apps poll (which also moves `hub.now` on).
- `onProgress` (the host's `window.hubProgress`) fills `hub.progress`; [updating.ts](../src/lib/components/hub/updating.ts) drives install, "Update all", the check screen and the update log.

`hub.status` is `$state.raw`: replace it, never mutate it. `hub.apps` is deep state, so the UI may patch an entry (for example `running`) until the next `status` replaces the list.

## Start-up order

1. [boot.ts](../src/lib/boot.ts) (imported first by the layout) puts the saved theme on `<html>` before anything paints. `theme` reads it back from there.
2. `init` in [hooks.client.ts](../src/hooks.client.ts) starts the error listeners ([errors-and-csp.md](errors-and-csp.md)).
3. [Hub.svelte](../src/lib/components/Hub.svelte) runs `installHostApi()` ([host-bridge.md](host-bridge.md)), which also applies the text size and starts its key listener, then `prepareHub()`; `onMount(runHub)`.

## Feature-local state

Runes modules that belong to one feature live next to it, not in `state/`:

| Module                                                             | What                                                                                                                                                                                                                                                                                                                                                                  | Persisted                                                             |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [setup/walkthrough.ts](../src/lib/components/setup/walkthrough.ts) | the hub's start setup: a `Walkthrough` ([svelte-components](../../../../packages/svelte-components/docs/components.md#start-setup)) with the hub's steps ([steps.ts](../src/lib/components/setup/steps.ts)), its Back key and `noAnswer` = `hub.error`; open or not, current step                                                                                     | `ag-setup-done`                                                       |
| [claude/key.ts](../src/lib/claude/key.ts)                          | the user's Claude API key (a `ClaudeKey` from @agoldenhub/page): `has` (is there one) and, outside the desktop app, `value` (`localKeyStore('agc.key')`). Under the desktop app the key stays in its main process (a `HiddenKeyStore`, the `claudeKey` call); `claudeKey.load()` at start asks for `has` and moves a key an earlier version left in `agc.key` into it | `agc.key` (Android, a browser; desktop: only until `load()` moves it) |

Other `localStorage` keys: `hub.last` (last `status` answer) and `hub.lastAll` (the "Update all" summary shown after the hub restarts itself). Always go through [storage.ts](../../../../packages/page/src/storage.ts) (@agoldenhub/page): storage can be missing or full, and its helpers never throw.

## Adding state

- Shared by several features → a class in `state/<name>.svelte.ts`, one exported instance, re-exported from `index.ts`, a row above.
- Used by one feature → a `.svelte.ts` next to that feature.
- Keep functions that call the host out of state classes; put them in the feature's `actions` module and have them write the state.
- Use `$state.raw` for values that are replaced whole (host answers, callbacks); `$state` for values the UI edits in place.
