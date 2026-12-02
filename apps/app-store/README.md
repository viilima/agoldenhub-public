# aGoldenHub (apps/app-store)

aGoldenHub: its page and the three platforms that show it. This folder only groups them; each is its own workspace, found by the `apps/*/*` workspace glob. New apps get the same layout from [`turbo gen app`](../../CLAUDE.md#starting-a-new-app).

| Folder                                     | Package                                | What                                                                                       |
| ------------------------------------------ | -------------------------------------- | ------------------------------------------------------------------------------------------ |
| [svelte-app](svelte-app/README.md)         | `@agoldenhub/app-store-svelte-app`     | the page: SvelteKit, built into one `build/index.html` that every platform shows           |
| [windows](windows/README.md)               | `@agoldenhub/app-store-windows`        | portable `aGoldenHub.exe`, running [@agoldenhub/desktop](../../packages/desktop/README.md) |
| [linux-appimage](linux-appimage/README.md) | `@agoldenhub/app-store-linux-appimage` | `aGoldenHub.AppImage`, running the same code                                               |
| [android](android/README.md)               | `@agoldenhub/app-store-android`        | the APK: a WebView around the svelte-app page                                              |
