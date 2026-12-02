# The page: layout, data and logic, tests, speed

The model is [apps/app-store/svelte-app](../../../../apps/app-store/svelte-app/README.md). When this file and that workspace disagree, read the workspace: it is the working example, and its [state.md](../../../../apps/app-store/svelte-app/docs/state.md) and [host-bridge.md](../../../../apps/app-store/svelte-app/docs/host-bridge.md) explain the two patterns everything else hangs on.

## Contents

- [Layout](#layout)
- [Data apart from logic](#data-apart-from-logic)
- [State](#state)
- [Host calls](#host-calls)
- [Tests](#tests)
- [Speed and size](#speed-and-size)
- [Things users notice](#things-users-notice)

## Layout

```
apps/<name>/svelte-app/
  src/routes/+layout.svelte      first paint, theme.css, page-wide CSS; nothing else
  src/routes/+page.svelte        renders the root component
  src/app.d.ts                   every name on window, host-injected (optional) and page-exposed
  src/lib/host.ts                the one place that puts functions on window for the hosts
  src/lib/contract/              shapes the page and its hosts share (exported type-only)
  src/lib/state/                 runes state several features read; index.ts barrel
  src/lib/components/<Root>.svelte, <Tab>.svelte…      screen parts
  src/lib/components/<feature>/  one folder per feature (below); index.ts barrel
  src/lib/styles/                page-wide CSS only this page needs
  src/lib/assets/                images imported by components (inlined into the page)
  static/                        files hosts read next to index.html
  tests/                         mirrors src/lib: src/lib/a/b.ts → tests/a/b.test.ts
  docs/                          state.md, host-bridge.md, and one file per further topic
```

A feature folder, with the job of each file:

```
components/timers/
  texts.ts            words (@agoldenhub/i18n messages)    data
  presets.ts          built-in presets, limits, defaults   data
  saved.ts            the stored shape + parse(unknown)    data's gatekeeper
  model.ts            pure functions                       logic
  timers.svelte.ts    runes state                          what changes
  bridge.ts           host calls for this feature          the machine
  actions.ts          what buttons do                      glue
  TimerList.svelte…   markup                               what shows
  index.ts            what the rest of the page may import
```

Not every feature needs every file; a feature with no host call has no `bridge.ts`. But a file never takes on a second job. Import across folders through `#lib/<folder>/index.js`; inside a folder, import the file directly. Keep files under 400 lines: a longer one is two things.

## Data apart from logic

The test for a data file: could someone change it (add a preset, fix a French word, raise a limit) without understanding any code? Then it holds only typed values.

```ts
// presets.ts: data. No functions, no imports of state.
export interface Preset {
	readonly id: string;
	readonly minutes: number;
	readonly category: string;
}
export const PRESETS = [
	{ id: 'break', minutes: 5, category: 'break' },
	{ id: 'lunch', minutes: 45, category: 'lunch' }
] as const satisfies readonly Preset[];
export const MAX_RUNNING = 12;
```

```ts
// model.ts: logic. Everything it needs comes in as arguments, including the time.
export const remainingMs = (endsAt: number, now: number): number => Math.max(0, endsAt - now);
export function canStart(running: number, max: number): boolean {
	return running < max;
}
```

Consequences worth holding to:

- `model.ts` never reads the clock, `localStorage`, `window` or state. `now` is a parameter. That is what lets its tests be plain and fast.
- No user-visible string in markup or logic: it comes from the feature's `texts.ts`, which reads the app's [@agoldenhub/i18n](../../../../packages/i18n/README.md#adding-words) messages (every language) the way [aGoldenNoise's](../../../../apps/golden-noise/svelte-app/src/lib/components/file/texts.ts) do. Logic returns a key or a value, never a sentence.
- Numbers with a meaning (a limit, a delay, a step) are named constants in the data file, not literals in the logic.
- **Saved data is untrusted data.** It was written by an older version, or by nothing, or the storage was full. `saved.ts` exports the type and one `parse…(value: unknown)` built from the `@agoldenhub/types` guards that returns a valid value or the default, never throws, and drops what it does not understand. Nothing else in the feature touches raw stored values.
- Data the hosts also read (a list both the page and the main process need) is a JSON file in `static/`, with its type and parser in `contract/`, as the hub does with its catalog.

## State

Follow [state.md](../../../../apps/app-store/svelte-app/docs/state.md): a class with `$state` / `$derived` fields in a `.svelte.ts` module, one exported instance. In addition:

- A value computed from other state is `$derived`. `$effect` is for talking to the outside (the DOM, the host, storage) and returns its clean-up; an effect that only sets other state is a `$derived` written the long way, and it runs late.
- `$state.raw` for values replaced whole (a host answer, a long log); `$state` for values the UI edits in place.
- State classes don't call the host. `actions.ts` calls, then writes the state.
- Importing a module starts nothing: no listener, timer or host call at import time. Things start from the root component (`onMount`, or one `start()` it calls).

## Host calls

One transport, `call(name, args): Promise<unknown>`, hides whether the host is Electron or Android ([how the hub does it](../../../../apps/app-store/svelte-app/docs/host-bridge.md)); it is one of the pieces to share, not rewrite ([sharing.md](sharing.md#what-exists-today)). Answers are `unknown` and are narrowed before use. In a plain browser there is no host: every call rejects with a sentence telling the user to open the app, and the page still renders. Features a host lacks are hidden by asking the host what it is, never by sniffing the user agent.

## Tests

Tests are part of each feature, written with it, in `tests/` at the mirrored path. What to copy from the hub's tests:

- **Names are sentences about behaviour**: `test('set ignores names that are no theme', …)`.
- **State modules are singletons**, so a test loads a fresh one: `vi.resetModules()` in `beforeEach`, then `(await import('#lib/state/theme.svelte.js')).theme` ([example](../../../../apps/app-store/svelte-app/tests/state/theme.test.ts)). Clear `localStorage` and anything put on `document` too.
- **The host is faked on `window`** and removed in `afterEach` ([example](../../../../apps/app-store/svelte-app/tests/components/hub/bridge.test.ts)). Test both transports and the plain-browser case.
- **Time is faked**: `vi.useFakeTimers()`, and `model.ts` gets `now` passed in, so no test waits.
- **Components are tested for what a user can see or do** (Testing Library, by role and text), not for their markup.
- **Saved data gets fixtures**: today's shape, each older shape the app ever wrote, `null`, a string that is not JSON, the right JSON with wrong types.

What must have tests: every `model.ts` (each branch), every `saved.ts`, every state module, every bridge, and each component with behaviour (a list that filters, a button that needs three presses). What may go without: files that are only data, and markup with no behaviour; `check-app.mjs` lists source files with no test so that each omission is a decision.

A bug fixed during the work gets a test that fails without the fix.

## Speed and size

The whole page is one `index.html` opened from disk, on phones too. There is no network, so the costs are parse time and work per frame.

- **Time comes from timestamps.** A running timer stores when it ends; what is left is `endsAt - now`. Counting down by subtracting a second per tick drifts, and stops while the page sleeps.
- **One clock.** A single `now` in state, advanced by one interval, drives every countdown; it runs only while something is counting and the page is visible (`visibilitychange`). No interval per timer, none at rest.
- **One-shot delays** use `Timer` from `@agoldenhub/types` (starting it again replaces the pending one), so nothing fires twice.
- **Saving is batched**: write a whole value through the storage helpers a moment after the last change, not on every keystroke.
- **Long lists** (a log that grows for years) render a window of them (the newest days, then "show more"), with keyed `{#each}`.
- **Assets are inlined**, so each one is paid for at every start. Use the theme's system font unless the user asked to keep the app's own; one small sound, not a set; SVG or small PNGs. Record the size of `build/index.html` in the progress file and look at what changed when it jumps.
- **No library for what forty lines do**: a pie chart is a few SVG paths; a date label is `Intl.DateTimeFormat`.
- **Listeners clean up**: `on` from `svelte/events` inside an effect that returns the remover.

## Things users notice

- All three themes, checked by eye: colours through the theme variables, nothing assumed dark.
- Text size: the page zooms in steps; nothing may overflow at the largest step or in a narrow window.
- Keyboard: every control reachable and operable; shortcuts (Space, Enter) do nothing while the user types in a field.
- Controls are real `<button>` / `<input>` elements with labels; state is announced (`aria-pressed`, `role="status"` for the toast); animation stops under `prefers-reduced-motion`.
- "Everything starts off": a setting that goes online, makes noise or runs in the background is off until the user turns it on, as in every aGolden app.
- Destructive actions ask again, and the host asks once more in a native dialog; the page alone can never delete.
- Never `{@html}` or `innerHTML` with anything the app did not write itself: a note, a category name or a host answer is text.
