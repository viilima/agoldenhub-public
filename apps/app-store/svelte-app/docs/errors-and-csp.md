# Errors and the Content Security Policy

The page runs inside hosts without devtools (a packaged Electron window, an Android WebView). So every error it can't show ends up in the host's log, and a broken part never leaves a blank window.

## Where an error goes

| Thrown in…                                                               | Caught by                                                                        | The user sees                                                                                       |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| rendering or an effect inside the Apps or Settings tab                   | that tab's `<svelte:boundary>` in [Hub.svelte](../src/lib/components/Hub.svelte) | _This part stopped working: …_ and **Try again** (`reset`); the other tab and the bars keep working |
| rendering the start setup                                                | its boundary in Hub.svelte                                                       | the setup closes (and counts as done) and the app shows                                             |
| SvelteKit starting or rendering the page itself                          | `handleError` in [hooks.client.ts](../src/hooks.client.ts)                       | [+error.svelte](../src/routes/+error.svelte): the message and **Reload**                            |
| an event handler, a timer, a promise nobody awaited (a failed host call) | the `error` / `unhandledrejection` listeners `init` adds in hooks.client.ts      | whatever the feature shows itself (usually a toast), or nothing                                     |

Every path calls `report(where, error)` ([report.ts](../src/lib/report.ts)), which sends `where: message (stack line)` to the host's `log` call ([host-bridge.md](host-bridge.md)): desktop writes `page error: …` into the update log (Settings → Show the update log), Android to logcat (`adb logcat -s aGoldenHub`). It also prints to the console for `npm run dev`. Each text is sent once, and 20 at most per start, so an error that repeats can't fill the log. `report` never throws.

A boundary only catches errors while rendering and in effects. A new screen part that can throw while rendering goes inside one of the boundaries (or gets its own); a new `$effect` or event handler needs nothing extra.

## The Content Security Policy

[vite.config.mjs](../vite.config.mjs) sets Kit's `csp` option. The hash router builds `index.html` as a prerendered shell, so Kit writes the policy as a `<meta http-equiv="content-security-policy">` into it, with the sha256 of the one inline script (the whole page, `bundleStrategy: 'inline'`). It applies in both hosts, which load the same file.

| Directive                               | Value                                                          | Why                                                                                                                                                                                              |
| --------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `default-src`                           | `'none'`                                                       | everything not listed is refused                                                                                                                                                                 |
| `script-src`                            | `'self'` + the hash Kit adds                                   | only the page's own script runs; nothing injected into the DOM can                                                                                                                               |
| `style-src`                             | `'self' 'unsafe-inline'`                                       | `style="…"` in templates and `app.html`; with `'unsafe-inline'` listed Kit adds no hashes (a hash would cancel it)                                                                               |
| `img-src`                               | `'self' data:`                                                 | the build inlines every image as a `data:` URI; `npm run dev` serves them as files                                                                                                               |
| `connect-src`                           | `https://api.anthropic.com` (dev: + `'self' ws://localhost:*`) | the page's only own request ([claude/agc.ts](../src/lib/claude/agc.ts), Android and a plain browser; the desktop app sends it from its main process): the Claude key can't be sent anywhere else |
| `base-uri`, `form-action`, `object-src` | `'none'`                                                       | no `<base>`, no form posts, no plugins                                                                                                                                                           |

What the policy doesn't touch: the host bridges (`HUBW`, `HUBA`… are injected objects), and the host calling page functions (Electron's `executeJavaScript`, Android's `evaluateJavascript`): both run outside the page's policy. Everything else the hosts fetch (GitHub, downloads) happens in the host, not the page.

### Changing it

- The page needs a new outside address: add it to `connect-src` (or `img-src`), and say so in the release notes ("No new internet connections" is a promise there).
- A `style="…"` can go; `'unsafe-inline'` can only go when none is left (templates and [app.html](../src/app.html)).
- Check a change: `npm run build`, then the `<meta>` in `build/index.html`; `npm start`, and the console (`ELECTRON_ENABLE_LOGGING=1`) shows any `Refused to …` line. A refused request also fires a `securitypolicyviolation` event in the page.
