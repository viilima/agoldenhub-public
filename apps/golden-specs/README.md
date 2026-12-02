# aGoldenSpecs (apps/golden-specs)

aGoldenSpecs: a spec report of the device it runs on (Windows and Linux PCs, Android phones, tablets and TVs), saved as a picture and a text file, explained by Claude with the user's own key. One SvelteKit page, the desktop main process both desktop shells run, and three platform shells, in the same layout as [aGoldenHub](../app-store/README.md). It is the released [agoldenspecs-public](https://github.com/SirGoldenTaco/agoldenspecs-public) rebuilt here: same ids, same saved data, versions from 1.6. This folder only groups the workspaces.

| Folder                                     | Package                                   | What                                                                                                               |
| ------------------------------------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| [svelte-app](svelte-app/README.md)         | `@agoldenhub/golden-specs-svelte-app`     | the page: SvelteKit, built into one `build/index.html`                                                             |
| [desktop](desktop/README.md)               | `@agoldenhub/golden-specs-desktop`        | the Electron main process: the hardware scan (systeminformation), saving, the save folder, the Claude key, updates |
| [windows](windows/README.md)               | `@agoldenhub/golden-specs-windows`        | Electron, portable `aGoldenSpecs.exe`, showing the page                                                            |
| [linux-appimage](linux-appimage/README.md) | `@agoldenhub/golden-specs-linux-appimage` | Electron, `aGoldenSpecs.AppImage`, showing the page                                                                |
| [android](android/README.md)               | `@agoldenhub/golden-specs-android`        | a WebView with the page as its assets, the APK                                                                     |

The shells depend on the svelte-app (and the desktop ones on desktop), so turbo builds those first. What crosses between the page and its hosts: [svelte-app/docs/host-bridge.md](svelte-app/docs/host-bridge.md).
