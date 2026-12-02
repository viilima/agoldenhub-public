# Components and theme

All components are Svelte 5 (`$props`, snippets) and style themselves with the CSS variables of [theme.css](../src/theme.css). Import them from the package root ([README](../README.md)).

## Components

| Component                                          | Props                                                                                                                                                                         | Snippets                                  | Notes                                                                                                                                                                                                                                                                   |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Button](../src/Button.svelte)                     | `variant?: 'plain' \| 'gold' \| 'danger' \| 'stop' \| 'mini'` (default `plain`), `size?: 'small'`, `class`, and every `<button>` attribute (`onclick`, `disabled`, `data-*`…) | `children` (required)                     | Always `type="button"`.                                                                                                                                                                                                                                                 |
| [Card](../src/Card.svelte)                         | `heading?: string`, `highlighted?: boolean` (gold border: an app with an update), `class`, every `<div>` attribute                                                            | `children`                                | `heading` renders as the card's section title.                                                                                                                                                                                                                          |
| [ConfirmDialog](../src/ConfirmDialog.svelte)       | `title: string`, `confirmText: string` (the gold button), `cancelText?: string` (default `Cancel`), `onanswer: (yes: boolean) => void`                                        | `children` (the question)                 | A Modal with Cancel and a gold confirm button. Cancel has the focus, so Enter alone never says yes; Cancel, ✕, Esc and a click on the backdrop answer `false`. Render it with `{#if}`; annotate the `onanswer` parameter (`(yes: boolean) => …`) so lint sees its type. |
| [Modal](../src/Modal.svelte)                       | `title: string`, `onclose: () => void`, `wide?: boolean` (900px)                                                                                                              | `children` (body), `actions` (button row) | `role="dialog"`, `aria-modal`. ✕, Esc and a click on the backdrop call `onclose`; focus returns to the element that had it. Render it with `{#if}`.                                                                                                                     |
| [ProgressBar](../src/ProgressBar.svelte)           | `width: string` (CSS length, e.g. `40%`), `size?: 'small' \| 'large'` (6px / 8px tall)                                                                                        | none                                      | Gold fill on `--well`; animates width changes.                                                                                                                                                                                                                          |
| [PullToRefresh](../src/PullToRefresh.svelte)       | `onrefresh: () => Promise<unknown>`, `pullText?`, `releaseText?`, `busyText?` (pill texts), `threshold?: number` (px, default 80)                                             | none                                      | Touch only: a pull down while the page is at the top shows a pill; letting go past `threshold` runs `onrefresh` (errors swallowed). Render it once per page.                                                                                                            |
| [SegmentedControl](../src/SegmentedControl.svelte) | `options: readonly { value: T; label: string }[]`, `value: T`, `onselect: (value: T) => void`, `label: string` (aria), `variant?: 'view' \| 'theme'` (also the group's class) | none                                      | Generic over `T extends string`. One button per option, `aria-pressed` on the chosen one. Controlled: update `value` in `onselect`.                                                                                                                                     |
| [SettingRow](../src/SettingRow.svelte)             | `title: string`, `hint?: string`, `line?: boolean`                                                                                                                            | `children` (the control, right)           | `line`: bold title with a rule under each row (the app rows of Settings, matching the `.sw` / `.t` rows the desktop host adds).                                                                                                                                         |
| [Spinner](../src/Spinner.svelte)                   | `size?: 'small' \| 'large'`, `done?: boolean`                                                                                                                                 | none                                      | `small` (default): ring beside "Starting…"; `large`: the check screen's ring, `done` stops it (green). No animation with `prefers-reduced-motion`.                                                                                                                      |
| [Switch](../src/Switch.svelte)                     | `checked?: boolean` (`$bindable`), `label?: string` (aria-label), `small?: boolean`, and every `<input>` attribute but `checked` (`id`, `name`, `onchange`…)                  | none                                      | A styled `<input type="checkbox">`: use `bind:checked` or `onchange`.                                                                                                                                                                                                   |
| [Tabs](../src/Tabs.svelte)                         | `tabs: readonly { value: T; label: string }[]`, `value: T`, `onselect: (value: T) => void`, `label?: string` (aria)                                                           | none                                      | Generic over `T extends string`. Full-width row of separate buttons, `aria-pressed` on the chosen one. Controlled, like SegmentedControl; annotate the `onselect` parameter (`(tab: Tab) => …`) so lint sees its type.                                                  |
| [Toast](../src/Toast.svelte)                       | `message: string`, `shown: boolean`, `onclose?: () => void`, every `<div>` attribute (`id`…)                                                                                  | none                                      | `role="status"`, fixed at the bottom; fades in while `shown`. With `onclose` it takes clicks and shows a ✕ that calls it. Timing is the caller's.                                                                                                                       |

## Logic

| Export                                              | What                                                                                                                                                                                                                                                       |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [PressToConfirm](../src/press-to-confirm.svelte.ts) | `new PressToConfirm(needed, windowMs)`: "press again to be sure". `press()` is `true` on the Nth press within `windowMs` of the last one (then starts over); `left` (`$state`) is presses still missing, `isArmed` once one is in, `disarm()` starts over. |

## Theme variables

[theme.css](../src/theme.css) sets the variables on `:root` (Dark) and changes them under `html[data-agtheme='light']` and `html[data-agtheme='amoled']`. It also sets `box-sizing`, the body font and the page background. [page.css](../src/page.css), imported right after it, holds the page-wide rules every page shares: `[hidden]` wins over any `display`, the text helpers `.muted`, `.small`, `.bad` and `.label` (a small upper-case caption) that components use, and slim scrollbars.

| Variable  | Used for                                   | Dark      | Light     |
| --------- | ------------------------------------------ | --------- | --------- |
| `--bg`    | page background                            | `#121417` | `#f3f4f6` |
| `--card`  | card / modal background                    | `#1b1f25` | `#ffffff` |
| `--card2` | raised surfaces inside a card, buttons     | `#232831` | `#eceef2` |
| `--line`  | borders and rules                          | `#2d333d` | `#d3d8df` |
| `--text`  | body text                                  | `#eceef2` | `#1b1f25` |
| `--muted` | secondary text                             | `#98a1ae` | `#5b6370` |
| `--gold`  | accent: gold buttons, switches, highlights | `#e3b341` | `#8c6400` |
| `--ink`   | text on gold                               | `#1b1503` | `#ffffff` |
| `--ok`    | success                                    | `#56d364` | `#1a7f37` |
| `--bad`   | errors, danger                             | `#ff7b72` | `#c22b2b` |
| `--dim`   | hints under a setting's name               | `#9aa1ad` | `#5b6370` |
| `--well`  | the track of a progress bar                | `#0e1013` | `#f7f8fa` |

AMOLED keeps the Dark colours but makes `--bg` and `--well` pure black and darkens `--card`, `--card2` and `--line`.

Every theme defines all twelve variables, so components use them without a fallback (`var(--line)`, not `var(--line, #2c3038)`). There are no other colour variables: use these.

## Adding a component

1. `src/<Name>.svelte`, generic (see [README](../README.md) for what belongs here), colours only through the variables above.
2. Export it from [src/index.ts](../src/index.ts).
3. A test in `tests/<Name>.test.ts`.
4. A row in the table above (a runes class without markup: `src/<name>.svelte.ts`, a row under Logic).
