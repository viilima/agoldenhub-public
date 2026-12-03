# aGoldenFinder (apps/golden-finder)

aGoldenFinder: give it a picture and it finds the biggest, sharpest copy on the web, with the reverse image search engines you choose. One SvelteKit page, the desktop shells' main process and three platform shells, scaffolded by `turbo gen app` ([CLAUDE.md](../../CLAUDE.md#starting-a-new-app)) in the same layout as [aGoldenHub](../app-store/README.md). This folder only groups them; each is its own workspace.

| Folder                                     | Package                                    | What                                                                                                                   |
| ------------------------------------------ | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| [svelte-app](svelte-app/README.md)         | `@agoldenhub/golden-finder-svelte-app`     | the page: SvelteKit, built into one `build/index.html`                                                                 |
| [desktop](desktop/README.md)               | `@agoldenhub/golden-finder-desktop`        | the Electron main process both desktop shells run (on [@agoldenhub/desktop-kit](../../packages/desktop-kit/README.md)) |
| [windows](windows/README.md)               | `@agoldenhub/golden-finder-windows`        | Electron, portable `aGoldenFinder.exe`, showing the page                                                               |
| [linux-appimage](linux-appimage/README.md) | `@agoldenhub/golden-finder-linux-appimage` | Electron, `aGoldenFinder.AppImage`, showing the page                                                                   |
| [android](android/README.md)               | `@agoldenhub/golden-finder-android`        | placeholder: the scaffold's WebView. aGoldenFinder has no Android version (searching needs native work there)          |

The shells depend on the svelte-app, and the desktop shells on `desktop`, so turbo builds those before any of them.
