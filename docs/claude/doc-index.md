# Doc index

Each topic is documented in exactly one file, listed here; every other file links to it instead of repeating it. When you add a topic, give it a home (the workspace's `README.md` or a file in its `docs/`) and add a line for it here.

## Root

- [README.md](../../README.md): the user-facing product readme (features, downloads, privacy). Not developer docs.
- [CHANGELOG.md](../../CHANGELOG.md): user-facing history, newest first.
- [.github/RELEASE-NOTES.md](../../.github/RELEASE-NOTES.md): the text at the top of the next GitHub release.
- [docs/monorepo.md](../monorepo.md): workspace dependencies, dependency versions (declared once, in the root `package.json`), install-script approvals (`allowScripts`, `.npmrc`), turbo tasks, Vitest projects, test coverage, benchmarks, the GitHub Actions test reporter, the README badges (tests, coverage, benchmarks, CodeQL), test parallelism, caching, env vars, the pre-commit hook, adding a workspace.
- [docs/claude/](.): agent guides: [commands](commands.md), [turbo](turbo.md), [where code goes](where-code-goes.md), [conventions](conventions.md), [new app](new-app.md), [worktrees](worktrees.md).
- [.github/SECURITY.md](../../.github/SECURITY.md): how to report a vulnerability.
- [docs/README.md](../README.md): the gallery of every aGolden app's screenshots (linked from each app's own repo, plus `docs/screenshots/`).

## apps/app-store/svelte-app (`@agoldenhub/app-store-svelte-app`): the page

- [apps/app-store/svelte-app/README.md](../../apps/app-store/svelte-app/README.md): what the page is, build settings, commands, folder layout, import conventions.
- [apps/app-store/svelte-app/docs/state.md](../../apps/app-store/svelte-app/docs/state.md): the runes state modules, who writes them, `localStorage` keys.
- [apps/app-store/svelte-app/docs/contract.md](../../apps/app-store/svelte-app/docs/contract.md): the `status` answer both hosts send (`HubInfo`, `AppEntry`, `updatable`), how desktop imports its types, how to change it.
- [apps/app-store/svelte-app/docs/catalog.md](../../apps/app-store/svelte-app/docs/catalog.md): `catalog.json` and `admin-can.json`, who reads them, adding an app.
- [apps/app-store/svelte-app/docs/errors-and-csp.md](../../apps/app-store/svelte-app/docs/errors-and-csp.md): where page errors go (`<svelte:boundary>`, `hooks.client.ts`, the `log` call) and the Content Security Policy in `vite.config.mjs`.
- [apps/app-store/svelte-app/docs/host-bridge.md](../../apps/app-store/svelte-app/docs/host-bridge.md): every name between page and host: `HUBW`, `trayOpt`, `HUBA`, `AGDanger`, `agAndroid`, the call table, the `window.*` functions hosts call.

## apps/app-store: aGoldenHub, its page and three platforms (a folder, not a workspace)

- [apps/app-store/README.md](../../apps/app-store/README.md): the four workspaces side by side; the recorded feature tours of every app (`docs/tours/*.mp4`) and what they found.

## apps/app-store/windows (`@agoldenhub/app-store-windows`) and apps/app-store/linux-appimage (`@agoldenhub/app-store-linux-appimage`): the desktop apps

- [apps/app-store/windows/README.md](../../apps/app-store/windows/README.md): the portable `.exe`: what is Windows-only here (helper, afterPack), commands.
- [apps/app-store/linux-appimage/README.md](../../apps/app-store/linux-appimage/README.md): the AppImage, commands.

## apps/app-store/android (`@agoldenhub/app-store-android`)

- [apps/app-store/android/README.md](../../apps/app-store/android/README.md): what it is, build requirements, env vars, source files.
- [apps/app-store/android/docs/architecture.md](../../apps/app-store/android/docs/architecture.md): loading the page from assets, the Java bridges, reading `catalog.json`, `status`, stored preferences.
- [apps/app-store/android/docs/updates.md](../../apps/app-store/android/docs/updates.md): APK installs, root installs, background checks, auto-update, permissions.
- [docs/android-testing.md](../android-testing.md): the pinned Android toolchain (`nix/android`), `npm run apk` inside it, trying an app in an emulator.

## apps/golden-timer: aGoldenTimer, its page and three platforms (the same layout as apps/app-store)

- [apps/golden-timer/README.md](../../apps/golden-timer/README.md): its workspaces side by side.
- [apps/golden-timer/svelte-app/README.md](../../apps/golden-timer/svelte-app/README.md): the timer's page (`@agoldenhub/golden-timer-svelte-app`).
- [apps/golden-timer/desktop/README.md](../../apps/golden-timer/desktop/README.md): aGoldenTimer's main process and preload (`@agoldenhub/golden-timer-desktop`): start-up, data on disk, bringing over data from versions before 1.4.
- [apps/golden-timer/windows/README.md](../../apps/golden-timer/windows/README.md) and [apps/golden-timer/linux-appimage/README.md](../../apps/golden-timer/linux-appimage/README.md): the desktop shells (`@agoldenhub/golden-timer-windows`, `@agoldenhub/golden-timer-linux-appimage`).
- [apps/golden-timer/android/README.md](../../apps/golden-timer/android/README.md): the Android app (`@agoldenhub/golden-timer-android`): what must stay the same for existing installs, build, source files.
- [apps/golden-timer/android/docs/architecture.md](../../apps/golden-timer/android/docs/architecture.md): loading the page, the bridges and every call, ringing while closed, stored preferences, notification channels, permissions.

## apps/golden-noise: aGoldenNoise, its page, three platforms and the desktop main process (the same layout as apps/app-store)

- [apps/golden-noise/README.md](../../apps/golden-noise/README.md): the five workspaces side by side.
- [apps/golden-noise/svelte-app/README.md](../../apps/golden-noise/svelte-app/README.md): the noise page (`@agoldenhub/golden-noise-svelte-app`).
- [apps/golden-noise/svelte-app/docs/state.md](../../apps/golden-noise/svelte-app/docs/state.md): its state modules and `agn.s` field by field (the released app's saved data).
- [apps/golden-noise/svelte-app/docs/host-bridge.md](../../apps/golden-noise/svelte-app/docs/host-bridge.md): every call between the noise page and its hosts, and the `window.*` functions they call.
- [apps/golden-noise/desktop/README.md](../../apps/golden-noise/desktop/README.md): the noise app's main process both desktop shells run (`@agoldenhub/golden-noise-desktop`), commands.
- [apps/golden-noise/desktop/docs/architecture.md](../../apps/golden-noise/desktop/docs/architecture.md): its folders, start-up, every call and where it is handled, data on disk matching the released app.
- [apps/golden-noise/windows/README.md](../../apps/golden-noise/windows/README.md) and [apps/golden-noise/linux-appimage/README.md](../../apps/golden-noise/linux-appimage/README.md): the desktop shells (`@agoldenhub/golden-noise-windows`, `@agoldenhub/golden-noise-linux-appimage`).
- [apps/golden-noise/android/README.md](../../apps/golden-noise/android/README.md): the Android shell (`@agoldenhub/golden-noise-android`).

## apps/golden-finder: aGoldenFinder, its page, the desktop main process and three platforms (the same layout as apps/golden-noise)

- [apps/golden-finder/README.md](../../apps/golden-finder/README.md): the five workspaces side by side.
- [apps/golden-finder/svelte-app/README.md](../../apps/golden-finder/svelte-app/README.md): the finder page (`@agoldenhub/golden-finder-svelte-app`).
- [apps/golden-finder/svelte-app/docs/state.md](../../apps/golden-finder/svelte-app/docs/state.md): its state modules and the released app's saved keys (`agoldenfinder:opt`, `agoldenfinder:hist`).
- [apps/golden-finder/svelte-app/docs/host-bridge.md](../../apps/golden-finder/svelte-app/docs/host-bridge.md): every call between the finder page and the desktop app.
- [apps/golden-finder/desktop/README.md](../../apps/golden-finder/desktop/README.md): the finder's main process both desktop shells run (`@agoldenhub/golden-finder-desktop`), commands.
- [apps/golden-finder/desktop/docs/architecture.md](../../apps/golden-finder/desktop/docs/architecture.md): its folders, start-up, every call and where it is handled (fetching, the engine windows, saving), data on disk matching the released app.
- [apps/golden-finder/windows/README.md](../../apps/golden-finder/windows/README.md) and [apps/golden-finder/linux-appimage/README.md](../../apps/golden-finder/linux-appimage/README.md): the desktop shells (`@agoldenhub/golden-finder-windows`, `@agoldenhub/golden-finder-linux-appimage`).
- [apps/golden-finder/android/README.md](../../apps/golden-finder/android/README.md): a placeholder Android shell (`@agoldenhub/golden-finder-android`); the app has no Android version.

## packages

- [packages/desktop/README.md](../../packages/desktop/README.md): the Electron main process both desktop apps run, commands, generated folders.
- [packages/desktop/docs/architecture.md](../../packages/desktop/docs/architecture.md): folders, layer rules, start-up, IPC and security, data on disk, the Windows helper protocol.
- [packages/desktop/docs/packaging.md](../../packages/desktop/docs/packaging.md): build → copy-page → electron-builder (shared base + per-app config), asar contents, native helper build, versions, releasing (push `release/v<version>`, merge its pull request) and the rules that guard it (rulesets, `.github/release.mjs`), the CI, Release and Release branch workflows.
- [packages/desktop-kit/README.md](../../packages/desktop-kit/README.md): what `@agoldenhub/desktop-kit` holds (the main-process code every aGolden desktop app shares), its exports, what belongs in it, commands.
- [packages/desktop-kit/docs/architecture.md](../../packages/desktop-kit/docs/architecture.md): its folders and layer rules, each module and what an app passes in.
- [packages/page/README.md](../../packages/page/README.md): what `@agoldenhub/page` holds (storage, host call transport, theme and text-size state, first paint) and what belongs in it.
- [packages/electron/README.md](../../packages/electron/README.md): what `@agoldenhub/electron` holds (the main-process code every desktop app shares: trust checks, file helpers, one copy, the app's own file, window hardening, the data folder, serving the page), what belongs in it.
- [packages/page-parts/README.md](../../packages/page-parts/README.md): what `@agoldenhub/page-parts` holds (screen parts every page shows that talk to the host: the danger zone, the tray switches, the start setup), what belongs in it.
- [packages/types/README.md](../../packages/types/README.md): what `@agoldenhub/types` exports, the "nothing app-specific" rule, runtime rules, commands.
- [packages/svelte-components/README.md](../../packages/svelte-components/README.md): using the component library, what belongs in it, commands.
- [packages/svelte-components/docs/components.md](../../packages/svelte-components/docs/components.md): each component's props and snippets, the theme CSS variables.
- [packages/tsconfig/README.md](../../packages/tsconfig/README.md): the TypeScript presets and which tsconfig extends which.
- [packages/eslint-config/README.md](../../packages/eslint-config/README.md): the shared lint rules and how a workspace config uses them.
