# @agoldenhub/app-store-windows (apps/app-store/windows)

aGoldenHub for Windows: packages the code in [@agoldenhub/desktop](../../../packages/desktop/README.md) as the portable `aGoldenHub.exe`. Nothing here runs except [src/main.ts](src/main.ts), which calls `clean()` and `start()` from that package.

What only the Windows app has:

- [electron-builder.config.cjs](electron-builder.config.cjs): the shared base plus the portable x64 target, `icon.ico`, `afterPack`, and the helper as an extra resource
- [ag-afterpack.cjs](ag-afterpack.cjs): writes `resources/app-files.json`, the list the Danger zone's Uninstall deletes from
- [helper/](helper/): the native helper program's source and build script (`native/aghelper.exe`); its protocol is in [architecture.md](../../../packages/desktop/docs/architecture.md#windows-helper)

## Commands

| Command                                                       | What                                                                      |
| ------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `npm run dist` (repo root)                                    | builds everything it needs, then electron-builder → `dist/aGoldenHub.exe` |
| `npm run helper -w @agoldenhub/app-store-windows`             | Windows only: compiles the helper into `native/aghelper.exe`              |
| `npx turbo run start --filter=@agoldenhub/app-store-windows`  | builds, then `electron .` (`npm start` at the root picks this on Windows) |
| `npm run typecheck -w @agoldenhub/app-store-windows` / `lint` | `src/` and the CommonJS build files                                       |

Generated, git-ignored: `out/`, `dist/`, `native/`, `update-config.json`. How packaging works: [packaging.md](../../../packages/desktop/docs/packaging.md).
