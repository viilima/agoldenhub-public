# {{ title }} (apps/{{ name }})

{{ title }}: one SvelteKit page and three platform shells that show it, scaffolded by `turbo gen app` ([CLAUDE.md](../../CLAUDE.md#starting-a-new-app)) in the same layout as [aGoldenHub](../app-store/README.md). This folder only groups them; each is its own workspace.

| Folder                                     | Package                                 | What                                                         |
| ------------------------------------------ | --------------------------------------- | ------------------------------------------------------------ |
| [svelte-app](svelte-app/README.md)         | `@agoldenhub/{{ name }}-svelte-app`     | the page: SvelteKit, built into one `build/index.html`       |
| [windows](windows/README.md)               | `@agoldenhub/{{ name }}-windows`        | Electron, portable `{{ title }}.exe`, showing the page       |
| [linux-appimage](linux-appimage/README.md) | `@agoldenhub/{{ name }}-linux-appimage` | Electron, `{{ title }}.AppImage`, showing the page           |
| [android](android/README.md)               | `@agoldenhub/{{ name }}-android`        | a WebView with the page as its assets, the APK               |

The shells depend on the svelte-app, so turbo builds the page before any of them.
