# aGoldenNoise (apps/golden-noise)

aGoldenNoise: one SvelteKit page, three platform shells that show it and the desktop shells' main process, scaffolded by `turbo gen app` ([CLAUDE.md](../../CLAUDE.md#starting-a-new-app)) in the same layout as [aGoldenHub](../app-store/README.md). This folder only groups them; each is its own workspace.

| Folder                                     | Package                                   | What                                                                                                                   |
| ------------------------------------------ | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| [svelte-app](svelte-app/README.md)         | `@agoldenhub/golden-noise-svelte-app`     | the page: SvelteKit, built into one `build/index.html`                                                                 |
| [desktop](desktop/README.md)               | `@agoldenhub/golden-noise-desktop`        | the Electron main process both desktop shells run (on [@agoldenhub/desktop-kit](../../packages/desktop-kit/README.md)) |
| [windows](windows/README.md)               | `@agoldenhub/golden-noise-windows`        | Electron, portable `aGoldenNoise.exe`, showing the page                                                                |
| [linux-appimage](linux-appimage/README.md) | `@agoldenhub/golden-noise-linux-appimage` | Electron, `aGoldenNoise.AppImage`, showing the page                                                                    |
| [android](android/README.md)               | `@agoldenhub/golden-noise-android`        | a WebView with the page as its assets, the APK                                                                         |

The shells depend on the svelte-app, and the desktop shells on `desktop`, so turbo builds those before any of them.
