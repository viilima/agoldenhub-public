# @agoldenhub/golden-noise-windows (apps/golden-noise/windows)

aGoldenNoise for Windows: the portable `aGoldenNoise.exe`. [src/main.ts](src/main.ts) only calls `clean()` and `start()` from [@agoldenhub/golden-noise-desktop](../desktop/README.md), the main process both shells run. The page is the [svelte-app](../svelte-app/README.md) build (with `lamejs.js` and its licence), copied into `page/` by [scripts/copy-page.mjs](scripts/copy-page.mjs) when this app builds; the main process loads it from there. The electron-builder settings are `desktopBase()` from [@agoldenhub/desktop](../../../packages/desktop/docs/packaging.md#electron-builder-settings) plus this platform's target, icon and the shared `afterPack` (the file list Uninstall of an unzipped copy deletes from) ([electron-builder.config.cjs](electron-builder.config.cjs)); `update-config.json` (GitHub token, written by CI) is packed when present.

| Command                                                          | What                                   |
| ---------------------------------------------------------------- | -------------------------------------- |
| `npx turbo run start --filter=@agoldenhub/golden-noise-windows`  | build, then `electron .`               |
| `npx turbo run dist --filter=@agoldenhub/golden-noise-windows`   | build, then electron-builder → `dist/` |
| `npm run typecheck -w @agoldenhub/golden-noise-windows` / `lint` | `src/` and the build config            |

Generated, git-ignored: `out/`, `page/`, `dist/`, `update-config.json`.
