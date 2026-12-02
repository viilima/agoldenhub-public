# Shared before new

Every aGolden app has the same themes, the same start setup, the same danger zone, the same way of remembering things, the same way of talking to its host. Written once, a fix reaches every app. Written per app, each copy ages on its own. So the question for every piece of code is "where does this already live?" before "how do I write it?".

## Contents

- [How to look](#how-to-look)
- [Where a piece belongs](#where-a-piece-belongs)
- [What exists today](#what-exists-today)
- [Extending a component](#extending-a-component)
- [Moving code into a package](#moving-code-into-a-package)
- [CSS](#css)
- [Types](#types)
- [Desktop main-process code](#desktop-main-process-code)
- [Android](#android)
- [When a new package is right](#when-a-new-package-is-right)

## How to look

Look before writing each feature, and sweep after writing all of them:

```sh
ls apps/*/                                                         # every other app
git grep -n -i '<the thing: toast, storage, theme, confirm…>' -- apps packages ':!*.md'
sed -n 1,40p packages/svelte-components/src/index.ts packages/types/src/index.ts
node .claude/skills/create-agolden-app/scripts/find-duplicates.mjs --app <name>
```

Read the two package docs once at the start; they are short and they are the catalogue: [components.md](../../../../packages/svelte-components/docs/components.md) (every component's props, the twelve theme variables) and the [types README](../../../../packages/types/README.md) (guards, versions, timers).

## Where a piece belongs

| The piece is…                                                                                                                             | It lives in                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| a type or pure helper any app could use, no DOM, no Node, no app names                                                                    | `packages/types/src/` ([rules](../../../../packages/types/README.md#rules))                                            |
| a component, a runes helper, a stylesheet or a theme rule with no app data                                                                | `packages/svelte-components/src/` ([what belongs](../../../../packages/svelte-components/README.md#what-belongs-here)) |
| page code every aGolden page needs, with the DOM but no markup (storage, theme and text-size state, first paint, the host call transport) | a package the pages share: see [When a new package is right](#when-a-new-package-is-right)                             |
| main-process code more than one desktop app needs                                                                                         | a package the desktop apps share: see [Desktop main-process code](#desktop-main-process-code)                          |
| a shape both the page and its own hosts use                                                                                               | the app's `svelte-app/src/lib/contract/`                                                                               |
| about this app only (its features, its words, its data)                                                                                   | `apps/<name>/`                                                                                                         |

"No app names" is the test for a package: if the code mentions timers, the hub's catalog or `HubInfo`, it is app code, and what gets shared is the generic part with the app's part passed in.

## What exists today

Packages (use directly): everything exported by [@agoldenhub/svelte-components](../../../../packages/svelte-components/src/index.ts) (Button, Card, Modal, ProgressBar, PullToRefresh, SegmentedControl, SettingRow, Spinner, Switch, Tabs, Toast, `PressToConfirm`, `theme.css`) and by [@agoldenhub/types](../../../../packages/types/src/index.ts) (`isRecord`, `prop`, `asString`, `asNumber`, `asBoolean`, `asStrings`, `errorMessage`, `compareVersions`, `tidyVersion`, `sleep`, `Timer`). The lists change; trust the two `index.ts` files over this paragraph.

Inside the hub's page, generic in nature and therefore the first candidates to **move** when a second app needs them (check each is still there, and still app-free, before relying on this list):

| In `apps/app-store/svelte-app/src/lib/`                        | What it is                                                                      | Hub-specific parts to leave behind or pass in           |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `storage.ts`                                                   | `localStorage` wrappers that never throw (`read`, `write`, `readJson`…)         | none                                                    |
| `state/theme.svelte.ts`, the theme half of `boot.ts`           | the Dark / Light / AMOLED choice, `data-agtheme`, the phone's bar colours       | none (the storage key is the same in every aGolden app) |
| `state/textsize.svelte.ts`                                     | page zoom in steps, Ctrl + / − / 0                                              | none                                                    |
| `components/setup/` (`walkthrough`, `firstRun`, `SetupScreen`) | the first-run "Start setup" walkthrough                                         | the steps and words are data: each app passes its own   |
| `components/danger/`, `DangerZone.svelte`                      | Settings → Danger zone, with the press-three-times buttons                      | the words naming the app                                |
| `components/hub/bridge.ts`                                     | one `call(name, args)` over the two host transports                             | the names `HUBW` / `HUBA` and the error text            |
| `components/Dialog.svelte`, `NameBar.svelte`                   | the page's own dialogs, the bar with the app's name                             | the app's name and buttons                              |
| `styles/hub.css`                                               | page-wide helpers (`[hidden]`, `.muted`, `.small`, `.bad`, the slim scrollbars) | anything that names a hub element                       |

In an existing aGolden app's one-file page these same pieces are the blocks whose ids start with `ag-` (`ag-setup`, `ag-danger-js`, `ag-updcard`, `ag-hubbar`, `ag-std`…): an older, hand-copied edition of what the hub now has in Svelte. Never port an `ag-` block. Use the Svelte edition, moving it into a package first.

## Extending a component

Open the component before deciding it doesn't fit. Usually the gap is one of:

- a look → a new value of its `variant` / `size` prop;
- a slot of content → a new optional snippet;
- a behaviour → a new optional prop whose default is today's behaviour.

The rule that keeps this safe: **every existing caller keeps working without being edited.** Add the test for the new case to the component's test file and the prop to its row in [components.md](../../../../packages/svelte-components/docs/components.md). Run the hub's tests as well as the package's, since the hub renders the same component.

Write a new component only when the thing is a different control (a number stepper is not a Switch), and then put it in the package if it knows nothing about the app ([Adding a component](../../../../packages/svelte-components/docs/components.md#adding-a-component)). If you are unsure whether an extension would bend a component too far (more than two or three new props for one caller is a sign), prefer a small new generic component over a prop pile, and say so in the commit message.

## Moving code into a package

One move per commit, with nothing else in it, so that a reviewer can see that nothing changed:

1. Run the owning app's tests and note that they pass.
2. `git mv` the file and its test into the package (tests mirror the source path there too). Remove what is app-specific by turning it into a parameter; do not improve anything else on the way.
3. Export it from the package's `index.ts` (or `exports` in its `package.json` for CSS).
4. Point the old app at the package; delete nothing it still uses.
5. `npx turbo run lint typecheck test --filter=<package>...` — the three dots mean "and everything that depends on it", so the hub is checked too.
6. Update the docs that own the topic (the package's README or doc, the hub page's README layout table, [state.md](../../../../apps/app-store/svelte-app/docs/state.md) for state and storage keys) and commit: `<package>: extract <thing> from the hub page (no behaviour change)`.

Then use it from the new app. If a move turns out to need a behaviour change in the hub, stop and ask the user; that is no longer a move.

## CSS

- Colours come from the twelve theme variables. An existing app's own variables (`--felt`, `--rail`, `--ember`…) are mapped onto them, not brought over; a colour with no counterpart is discussed with the user (it would need a value in all three themes) before a thirteenth variable is added to `theme.css`.
- A rule that styles a shared control belongs in that component's `<style>`; if you are restyling a Button from outside, the Button needs a variant.
- Rules two pages need (helpers, scrollbars, the start-setup wait) go into a stylesheet the components package exports, the way `theme.css` is exported, and both pages import it. Rules one page needs stay in that page's `src/lib/styles/`.
- Inside one app, the same declarations in two components mean a missing component or a missing helper class. `find-duplicates.mjs` lists them.
- Component styles are scoped; reach for `:global` only for elements a host or a library creates.

## Types

- Generic (a `Result`, a guard, a duration helper) → `packages/types`, with its guard and its test, no DOM or Node types.
- A convention every aGolden host follows (the danger-zone answer, the tray options) → next to the shared code that speaks it, not in `packages/types`, which knows no host.
- This app's saved data and host calls → the app's `contract/` or the feature's `saved.ts`.
- Never declare the same shape twice "to avoid an import". Import the type (`import type`), or move it down to where both can reach it.

## Desktop main-process code

[packages/desktop](../../../../packages/desktop/docs/architecture.md) is the hub's main process. What any app's main process can use is in [@agoldenhub/electron](../../../../packages/electron/README.md): the page trust checks and call router, file helpers, one running copy (`claim`), the app's own file (`self`), window hardening (`guardWindow`), the `~/aGolden/<app>/Settings` data folder (`useHome`), serving the page at an old `http://localhost` address (`servePage`). Scaffolded apps list `packages/desktop` as a **devDependency** only, for its `electron-builder` base settings, so none of the hub's code is packed into their app.

- Something the hub's main process has that is not in `@agoldenhub/electron` yet (the tray and window options, the native confirm dialogs, the danger zone): move it there, with no hub names, before the new app uses it; retyping it, or porting the old app's `tray.js` / `danger.js`, creates the second copy this skill exists to prevent. This changes code the shipped hub runs, so **tell the user first**, in plain words, and offer the smaller alternative: a first version without those desktop extras.
- The app's own main-process code goes in `apps/<name>/desktop` (`@agoldenhub/<name>-desktop`), as [aGoldenTimer's](../../../../apps/golden-timer/desktop/README.md) does.

Whatever the app's own main-process code is, write it once: the Windows and Linux shells stay a few lines that start it, as the hub's do ([windows/src/main.ts](../../../../apps/app-store/windows/src/main.ts)). If the two shells' `main.ts` are about to diverge from "open a window", that code needs one home both import.

## Android

Java cannot import the TypeScript packages, and each Android app keeps its own copy of the few rules it needs. Between two Android apps, though, whole classes repeat (a `Danger.java`, the update check). Sharing them means a Gradle library module, which is only worth doing where it can be built and tested: check for Gradle and the Android SDK. With the toolchain, propose the shared module to the user; without it, keep the class in the app, write its origin in its header comment, and record the pair of paths under "Shared work" in the progress file as known debt. Don't refactor Android code you cannot compile.

## When a new package is right

A new package is right when code must be shared and no existing package's "what belongs here" rule admits it; the commonest case is page code that needs the DOM but is not a component (storage, theme state). Before creating one:

- Name it for what it holds, never for the app that needed it first, and put several related helpers in one package instead of one package per helper.
- Follow [Adding a workspace](../../../../docs/monorepo.md#adding-a-workspace): tsconfig preset, ESLint config, `tests/` with a `vitest.config.ts`, a README that states what belongs in it, a line in CLAUDE.md's index and its "Where new code goes" table, a row in monorepo.md.
- Tell the user in one plain sentence what it is for. A package is a long-lived decision; it should not appear unannounced.

If the alternative is a looser rule for an existing package (DOM types in `packages/types`, app data in `svelte-components`), the new package is the better choice: those rules are what keep the existing packages usable everywhere.
