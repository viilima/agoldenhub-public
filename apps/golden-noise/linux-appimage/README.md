# @agoldenhub/golden-noise-linux-appimage (apps/golden-noise/linux-appimage)

aGoldenNoise for Linux: `aGoldenNoise.AppImage`. [src/main.ts](src/main.ts) only calls `clean()` and `start()` from [@agoldenhub/golden-noise-desktop](../desktop/README.md), the main process both shells run. The page is the [svelte-app](../svelte-app/README.md) build (with `lamejs.js` and its licence), copied into `page/` by [scripts/copy-page.mjs](scripts/copy-page.mjs) when this app builds; the main process loads it from there. The electron-builder settings are `desktopBase()` from [@agoldenhub/desktop](../../../packages/desktop/docs/packaging.md#electron-builder-settings) plus this platform's target and icon ([electron-builder.config.cjs](electron-builder.config.cjs)); `update-config.json` (GitHub token, written by CI) is packed when present.

| Command                                                                 | What                                   |
| ----------------------------------------------------------------------- | -------------------------------------- |
| `npx turbo run start --filter=@agoldenhub/golden-noise-linux-appimage`  | build, then `electron .`               |
| `npx turbo run dist --filter=@agoldenhub/golden-noise-linux-appimage`   | build, then electron-builder → `dist/` |
| `npm run typecheck -w @agoldenhub/golden-noise-linux-appimage` / `lint` | `src/` and the build config            |

Generated, git-ignored: `out/`, `page/`, `dist/`, `update-config.json`.
