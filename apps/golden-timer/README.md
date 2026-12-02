# aGoldenTimer (apps/golden-timer)

aGoldenTimer: one SvelteKit page, three platform shells that show it, and the main process both desktop shells run. Scaffolded by `turbo gen app` ([CLAUDE.md](../../CLAUDE.md#starting-a-new-app)) in the same layout as [aGoldenHub](../app-store/README.md). This folder only groups them; each is its own workspace.

| Folder                                     | Package                                   | What                                                        |
| ------------------------------------------ | ----------------------------------------- | ----------------------------------------------------------- |
| [svelte-app](svelte-app/README.md)         | `@agoldenhub/golden-timer-svelte-app`     | the page: SvelteKit, built into one `build/index.html`      |
| [desktop](desktop/README.md)               | `@agoldenhub/golden-timer-desktop`        | the Electron main process and preload both desktop apps run |
| [windows](windows/README.md)               | `@agoldenhub/golden-timer-windows`        | Electron, portable `aGoldenTimer.exe`: starts `desktop`     |
| [linux-appimage](linux-appimage/README.md) | `@agoldenhub/golden-timer-linux-appimage` | Electron, `aGoldenTimer.AppImage`: starts `desktop`         |
| [android](android/README.md)               | `@agoldenhub/golden-timer-android`        | a WebView with the page as its assets, the APK              |

The shells depend on the svelte-app, so turbo builds the page before any of them.
