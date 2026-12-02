# aGoldenHub (apps/app-store)

aGoldenHub: its page and the three platforms that show it. This folder only groups them; each is its own workspace, found by the `apps/*/*` workspace glob. New apps get the same layout from [`turbo gen app`](../../CLAUDE.md#starting-a-new-app).

| Folder                                     | Package                                | What                                                                                       |
| ------------------------------------------ | -------------------------------------- | ------------------------------------------------------------------------------------------ |
| [svelte-app](svelte-app/README.md)         | `@agoldenhub/app-store-svelte-app`     | the page: SvelteKit, built into one `build/index.html` that every platform shows           |
| [windows](windows/README.md)               | `@agoldenhub/app-store-windows`        | portable `aGoldenHub.exe`, running [@agoldenhub/desktop](../../packages/desktop/README.md) |
| [linux-appimage](linux-appimage/README.md) | `@agoldenhub/app-store-linux-appimage` | `aGoldenHub.AppImage`, running the same code                                               |
| [android](android/README.md)               | `@agoldenhub/app-store-android`        | the APK: a WebView around the svelte-app page                                              |

## Feature tours

Recordings of every app's page clicked through feature by feature, each step checked by an assertion. A caption bar at the bottom shows the step: blue while it runs, green when its check passed (red would mean it failed). Recorded on 2 December 2026 from branch `app/golden-noise` (aGoldenHub, aGoldenTimer and aGoldenNoise together), in Chrome through WebdriverIO, against each app's built `build/index.html` with a fake desktop host. No sound track.

| App                                          | Steps passed | What it goes through                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------------- | -----------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [aGoldenHub](docs/tours/hub.mp4) (3 min)     |      45 / 45 | start setup (run, Back, Skip, run again); Check for updates (Later, Update all, up to date, offline); the four views, search and Esc, the tile pop-up; Open / Stop / Force close, Install, Update, Uninstall, Run as administrator; What's new with a Claude key; every Settings switch, themes, text size, Danger zone; the Android layout |
| [aGoldenTimer](docs/tours/timer.mp4) (3 min) |      50 / 50 | coin flip, calls, streaks, best of 3; d3 to d20; history; own flip sound; random timer (ranges, start, pause, stop, survives a reload); Time's up (dismiss, hidden time, flash, auto-start after a won call); French                                                                                                                        |
| [aGoldenNoise](docs/tours/noise.mp4) (6 min) |      68 / 68 | start setup; colours, textures, sliders, Randomize / Nudge / Reset, locks, sound codes; Listen; history (favourites, rename, delete); length and file type; making an MP3 and a WAV (header bytes checked), cancel, full disk; speakers with Claude look-up and safe limits; Settings, the update line, Danger zone; survives a reload      |

What these don't show, because the host is faked: real downloads and installs, the SHA-256 check, Windows' administrator prompt, the tray, start with Windows, files written to disk, the real Claude API, sound actually playing, and the Electron and Android shells themselves.

Found while recording, not fixed yet:

- aGoldenHub, Settings → Updates: **Force update** always answers _That didn't work: this copy can't install updates._ (`UpdatesCard.svelte` passes a stub).
- aGoldenHub on the desktop: a saved Claude key can't be removed (the key field starts empty and has no remove button; Android and a browser can).
- aGoldenTimer: the **Timers & log** and **Settings** tabs are empty on this branch.
