# @agoldenhub/golden-specs-linux-appimage (apps/golden-specs/linux-appimage)

aGoldenSpecs for Linux: `aGoldenSpecs.AppImage`. [src/main.ts](src/main.ts) opens one window showing `page/index.html`: the [svelte-app](../svelte-app/README.md) build, copied in by [scripts/copy-page.mjs](scripts/copy-page.mjs) when this app builds. The electron-builder settings are `desktopBase()` from [@agoldenhub/desktop](../../../packages/desktop/docs/packaging.md#electron-builder-settings) plus this platform's target ([electron-builder.config.cjs](electron-builder.config.cjs)).

| Command                                                                 | What                                   |
| ----------------------------------------------------------------------- | -------------------------------------- |
| `npx turbo run start --filter=@agoldenhub/golden-specs-linux-appimage`  | build, then `electron .`               |
| `npx turbo run dist --filter=@agoldenhub/golden-specs-linux-appimage`   | build, then electron-builder → `dist/` |
| `npm run typecheck -w @agoldenhub/golden-specs-linux-appimage` / `lint` | `src/` and the build config            |

Generated, git-ignored: `out/`, `page/`, `dist/`.
