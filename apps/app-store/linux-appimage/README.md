# @agoldenhub/app-store-linux-appimage (apps/app-store/linux-appimage)

aGoldenHub for Linux: packages the code in [@agoldenhub/desktop](../../../packages/desktop/README.md) as `aGoldenHub.AppImage`. Nothing here runs except [src/main.ts](src/main.ts), which calls `clean()` and `start()` from that package.

What only the Linux app has: [electron-builder.config.cjs](electron-builder.config.cjs) (the shared base plus the AppImage x64 target, `icon.png`, category) and `desktopName` in [package.json](package.json) (the `.desktop` file name the AppImage uses).

## Commands

| Command                                                              | What                                                                           |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `npm run dist:linux` (repo root)                                     | builds everything it needs, then electron-builder → `dist/aGoldenHub.AppImage` |
| `npx turbo run start --filter=@agoldenhub/app-store-linux-appimage`  | builds, then `electron .` (`npm start` at the root picks this on Linux)        |
| `npm run typecheck -w @agoldenhub/app-store-linux-appimage` / `lint` | `src/` and the CommonJS build file                                             |

Generated, git-ignored: `out/`, `dist/`, `update-config.json`. How packaging works: [packaging.md](../../../packages/desktop/docs/packaging.md).
