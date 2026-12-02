# @agoldenhub/i18n

The words of every aGolden page in every language, and which language the page shows. Words are [Paraglide JS](https://inlang.com/m/gerre34r/library-inlang-paraglideJs) messages (v2, `@inlang/paraglide-js`) compiled from one [inlang](https://inlang.com) project. Locales: `en` (the base) and `fr`.

```ts
import { m } from '@agoldenhub/i18n';

m.setup_title(); // 'Start setup' or 'Configuration de départ'
m.danger_pressMore({ count: 2 }); // 'Press 2 more times'
m.setup_title({}, { locale: 'fr' }); // one language, whatever is on screen (tests, previews)
```

## Layout: one message set, one file per owner

| Path                                                         | What                                                                                                                                                                                 |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [project.inlang/settings.json](project.inlang/settings.json) | the inlang project: locales, and the message files (`pathPattern`, one entry per owner). `modules` is empty: the message-format plugin comes from `node_modules` (see the build)     |
| `messages/components/{locale}.json`                          | the words of [@agoldenhub/svelte-components](../svelte-components/README.md) (start setup, Updates, Danger zone, Claude, tray rows, language picker): keys `setup_*`, `updates_*`, … |
| `messages/golden-noise/{locale}.json`                        | aGoldenNoise's own words: keys `noise_<feature>_<word>`                                                                                                                              |
| [scripts/compile.mjs](scripts/compile.mjs)                   | `npm run build`: compiles the project into `src/paraglide/` (generated, git-ignored)                                                                                                 |
| [src/language.ts](src/language.ts)                           | which language shows, the saved choice, `chooseLanguage`, `paintLanguage`                                                                                                            |
| [src/index.ts](src/index.ts)                                 | the way in: `m`, the language functions, `Locale`, `locales`; defines the `custom-saved` strategy before any message is read                                                         |

Why one message set for every page and shared package, and not one inlang project per workspace that owns words:

- **One current language.** Each compiled Paraglide output has its own runtime and its own `getLocale()`. With one project there is one runtime, so the page and every shared component it shows can't disagree on the language.
- **One runtime in each page.** Each project would add its own copy of the runtime to the page's single inlined `index.html`; here there is one.
- **Nothing extra at start-up.** Messages are compiled one module per message (`outputStructure: 'message-modules'`), and each page bundles only the messages it calls: aGoldenHub's build holds none of aGoldenNoise's words. Every message holds all its languages (the page is one file opened from `file://`: no per-language builds, no fetching).
- **Owners keep their own files.** Each workspace's words are in their own file under `messages/`, with their own key prefix; adding an app adds a file and one line to `pathPattern`.

Not here yet: aGoldenTimer's own words are still English / French objects in its `texts.ts` files, picked with `currentLocale() === 'fr'` (its `src/lib/texts.ts`), so they follow the same language; aGoldenHub's own screens have English words only. Moving them is adding their keys under `messages/golden-timer/` and `messages/app-store/`.

The cost: changing any word rebuilds this package, so every page's cached tasks run again.

### Start-up size

Each page's `build/index.html` (bytes, gzip in brackets) before Paraglide and after (December 2026): the runtime, the shared words in both languages and the language picker, plus aGoldenNoise's own words now in both languages (before, its French objects were also bundled but its shared words were English only).

| Page         | Before            | After             | Change           |
| ------------ | ----------------- | ----------------- | ---------------- |
| aGoldenHub   | 383 996 (198 522) | 404 378 (204 172) | +20 382 (+5 650) |
| aGoldenNoise | 278 919 (101 127) | 311 191 (108 728) | +32 272 (+7 601) |
| aGoldenTimer | 238 351 (91 419)  | 241 541 (92 268)  | +3 190 (+849)    |

aGoldenHub's build holds none of aGoldenNoise's messages (tree-shaken), and none of the runtime's URL or cookie code.

## Which language shows

`getLocale()` follows the strategy set in `scripts/compile.mjs`, in order:

1. `custom-saved`: the language the user picked, `localStorage` key `ag-lang` (a locale code; missing means "the same as the system"). A value that is no locale of the project is ignored.
2. `preferredLanguage`: the system's, `navigator.languages` (Electron and the Android WebView pass the OS's languages on); a regional variant matches its language (`fr-CA` → `fr`).
3. `baseLocale`: English.

No URL, cookie or server strategy: each page is one inlined `index.html` opened from `file://` with hash routing. The choice is saved only by `chooseLanguage` (Paraglide's own `localStorage` strategy would save the system's language on first read, so following the system could never be picked again). The language is read once per load: `chooseLanguage(choice)` saves it and reloads the page when the language on screen changes. `paintLanguage()` sets `<html lang>` at the first paint (each page's `boot.ts`).

| Export                                                         | What                                                                                                          |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `m`                                                            | the messages                                                                                                  |
| `currentLocale()`, `savedLocale()`, `systemLocale()`           | the language on screen; the picked one (or undefined); the system's (or English)                              |
| `chosenLanguage()`                                             | a locale, or `'system'`                                                                                       |
| `chooseLanguage(choice, { beforeReload?, reload? })`           | saves the choice (`'system'` removes it), reloads when the language on screen changes; answers whether it did |
| `paintLanguage()`                                              | `<html lang>` = the language on screen                                                                        |
| `markLanguageAsked()`                                          | `ag-lang-asked` = `1`: the start setup showed the language list (the released apps' key)                      |
| `LANGUAGE_NAMES`, `hasLanguageChoice`, `locales`, `baseLocale` | each language's own and English name; more than one language                                                  |

The language list on screen is [LanguagePicker / LanguageCard](../svelte-components/docs/components.md#language) in svelte-components.

## Adding words

1. Add the key to every `messages/<owner>/{locale}.json` (English is the base; a key missing in `fr` shows the English words). Plurals and other variants use the [inlang message format](https://inlang.com/m/reootnfj/plugin-inlang-messageFormat) (`danger_pressMore` is an example).
2. `npm run build -w @agoldenhub/i18n` (turbo runs it before anything that depends on this package).
3. `import { m } from '@agoldenhub/i18n'` and call `m.<key>()`. Texts read at module load are fine: the page reloads when the language changes.

Adding a language: add it to `locales` in `settings.json`, a `{locale}.json` per owner, and its names in `LANGUAGE_NAMES` (a type error until you do).

## Commands

| Command                                        | What                                       |
| ---------------------------------------------- | ------------------------------------------ |
| `npm run build -w @agoldenhub/i18n`            | compile the messages into `src/paraglide/` |
| `npx turbo run test --filter=@agoldenhub/i18n` | its tests (builds it first)                |
| `npm run typecheck -w @agoldenhub/i18n`        | svelte-check                               |
| `npm run lint -w @agoldenhub/i18n`             | ESLint                                     |
