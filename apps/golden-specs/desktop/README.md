# @agoldenhub/golden-specs-desktop (apps/golden-specs/desktop)

aGoldenSpecs' Electron main process, the one both desktop shells run: it answers every call the [specs page](../svelte-app/README.md) makes on the desktop ([host-bridge.md](../svelte-app/docs/host-bridge.md)): the hardware scan (with [systeminformation](https://systeminformation.io/)), saving reports into the save folder and opening or showing them, choosing that folder, the Claude request, the encrypted vault for the Claude key, updating itself from its GitHub releases, and, through [@agoldenhub/desktop-kit](../../../packages/desktop-kit/README.md), one copy at a time, the window and tray options, Start with Windows / at sign-in and the Danger zone. ES modules; its runtime dependencies besides Electron are the kit, [@agoldenhub/types](../../../packages/types/README.md) and `systeminformation`. The `scan` answer's type (`WireReport`) is imported type-only from the page's [contract](../svelte-app/src/lib/contract/report.ts).

It doesn't run or package on its own. The two shells do, each with a `main.ts` that calls `clean()` then `start()` from here, and their own electron-builder target:

- [apps/golden-specs/windows](../windows/README.md): the portable `aGoldenSpecs.exe`
- [apps/golden-specs/linux-appimage](../linux-appimage/README.md): `aGoldenSpecs.AppImage`

The shells copy the page into their own `page/` (it is loaded from there); this package holds the app's icons ([icons/](icons/), from the released app).

## Exports

| Export                     | What                                                                                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.` → `clean()`, `start()` | `clean()` removes this app's portable/AppImage variables from the environment; `start()` starts everything ([shell/start.ts](src/shell/start.ts)) |
| `./icons/*`                | `icon.png` (window, tray, Linux) and `icon.ico` (the Windows .exe), for the shells' electron-builder settings                                     |

## Commands

| Command                                                                | What                                                                   |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `npx turbo run build --filter=@agoldenhub/golden-specs-desktop`        | `tsc` (`src/` → `out/`, with `.d.ts`), after the kit's build           |
| `npm run test -w @agoldenhub/golden-specs-desktop`                     | Vitest in Node (no Electron, no hardware read); tests live in `tests/` |
| `npm run typecheck -w @agoldenhub/golden-specs-desktop` / `lint`       | `src/` and `tests/` / ESLint                                           |
| `npx turbo run start --filter=@agoldenhub/golden-specs-linux-appimage` | build everything it needs and run the Linux shell                      |

To see what the collector finds on this machine without a window, build, then run `collect()` from `out/core/collect.js` in Node (it needs only `systeminformation`): `node -e "import('./apps/golden-specs/desktop/out/core/collect.js').then(m => m.collect()).then(r => console.log(JSON.stringify(r, null, 1)))"`.

Generated, git-ignored: `out/`.

## Docs

- [docs/architecture.md](docs/architecture.md): folders, start-up, the calls and where each is handled, the collector's rules, data on disk and how it matches the released app
