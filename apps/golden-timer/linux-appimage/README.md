# @agoldenhub/golden-timer-linux-appimage (apps/golden-timer/linux-appimage)

aGoldenTimer for Linux: `aGoldenTimer.AppImage`. [src/main.ts](src/main.ts) only starts aGoldenTimer's main process, [@agoldenhub/golden-timer-desktop](../desktop/README.md), shared with the other desktop app. It shows `page/`: the [svelte-app](../svelte-app/README.md) build, copied in by [scripts/copy-page.mjs](scripts/copy-page.mjs) when this app builds. The electron-builder settings are `desktopBase()` from [@agoldenhub/desktop](../../../packages/desktop/docs/packaging.md#electron-builder-settings) plus this platform's target ([electron-builder.config.cjs](electron-builder.config.cjs)).

| Command                                                                 | What                                   |
| ----------------------------------------------------------------------- | -------------------------------------- |
| `npx turbo run start --filter=@agoldenhub/golden-timer-linux-appimage`  | build, then `electron .`               |
| `npx turbo run dist --filter=@agoldenhub/golden-timer-linux-appimage`   | build, then electron-builder → `dist/` |
| `npm run typecheck -w @agoldenhub/golden-timer-linux-appimage` / `lint` | `src/` and the build config            |

Generated, git-ignored: `out/`, `page/`, `dist/`.
