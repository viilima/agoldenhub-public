# @agoldenhub/golden-finder-desktop (apps/golden-finder/desktop)

aGoldenFinder's Electron main process, the one both desktop shells run: it answers every call the [finder page](../svelte-app/README.md) makes on the desktop ([host-bridge.md](../svelte-app/docs/host-bridge.md)): the search engines' hidden windows, fetching pictures and pages, saving copies, the clipboard, updating itself from its GitHub releases, and, through [@agoldenhub/desktop-kit](../../../packages/desktop-kit/README.md), one copy at a time, the window and tray options, Start with Windows / at sign-in and the Danger zone. ES modules; its runtime dependencies besides Electron are the kit and [@agoldenhub/types](../../../packages/types/README.md).

It doesn't run or package on its own. The two shells do, each with a `main.ts` that calls `clean()` then `start()` from here, and their own electron-builder target:

- [apps/golden-finder/windows](../windows/README.md): the portable `aGoldenFinder.exe`
- [apps/golden-finder/linux-appimage](../linux-appimage/README.md): `aGoldenFinder.AppImage`

The shells copy the page into their own `page/` (it is loaded from there); this package holds the app's icons ([icons/](icons/), from the released app).

## Exports

| Export                     | What                                                                                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.` → `clean()`, `start()` | `clean()` removes this app's portable/AppImage variables from the environment; `start()` starts everything ([shell/start.ts](src/shell/start.ts)) |
| `./icons/*`                | `icon.png` (window, tray, Linux) and `icon.ico` (the Windows .exe), for the shells' electron-builder settings                                     |

## Commands

| Command                                                                 | What                                                         |
| ----------------------------------------------------------------------- | ------------------------------------------------------------ |
| `npx turbo run build --filter=@agoldenhub/golden-finder-desktop`        | `tsc` (`src/` → `out/`, with `.d.ts`), after the kit's build |
| `npm run test -w @agoldenhub/golden-finder-desktop`                     | Vitest in Node (no Electron); tests live in `tests/`         |
| `npm run typecheck -w @agoldenhub/golden-finder-desktop` / `lint`       | `src/` and `tests/` / ESLint                                 |
| `npx turbo run start --filter=@agoldenhub/golden-finder-linux-appimage` | build everything it needs and run the Linux shell            |

Generated, git-ignored: `out/`.

## Docs

- [docs/architecture.md](docs/architecture.md): folders, start-up, the calls and where each is handled, data on disk and how it matches the released app
