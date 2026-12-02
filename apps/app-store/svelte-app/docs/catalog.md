# App catalog (`catalog.json`, `admin-can.json`)

The list of aGolden apps is data, not code. Both files live in [static/](../static/); the types are in [src/lib/contract/catalog.ts](../src/lib/contract/catalog.ts).

## Where they are read

| Reader                                                                                                              | How                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vite ([this workspace](../README.md))                                                                               | copies `static/` next to `build/index.html`. The page itself never reads the catalog: it gets the app list from the host's `status` answer ([contract.md](contract.md)).                                                                             |
| Desktop ([core/catalog.ts](../../../../packages/desktop/src/core/catalog.ts))                                       | reads both from `page/` (copied there from the ui build, see [packaging](../../../../packages/desktop/docs/packaging.md)). On Linux each entry's `win` is replaced by one made from `linux` (or `null`), so the rest of the code works on one shape. |
| Android ([Hub.java](../../android/app/src/main/java/com/agolden/hub/Hub.java) `apps()`)                             | reads `catalog.json` from the APK assets and keeps only entries with an `android` object. `admin-can.json` is kept out of the APK ([android build](../../android/docs/architecture.md)).                                                             |
| Other aGolden pages ([aGoldenNoise's hub/apps.ts](../../../golden-noise/svelte-app/src/lib/components/hub/apps.ts)) | import it at build time through this workspace's `./catalog.json` export, for Settings → aGoldenHub and its bar (name, icon, `desc`; never install data)                                                                                             |

## `catalog.json`: one entry per app

| Field                       | Meaning                                                                                                                                                                                                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `key`                       | stable id; also the icon file name and the key of every per-app setting. `hub` is aGoldenHub itself.                                                                                                                                                               |
| `name`, `desc`              | shown on the card                                                                                                                                                                                                                                                  |
| `icon`                      | an emoji, shown when there is no icon file                                                                                                                                                                                                                         |
| `repo`                      | GitHub repo under `viilima/`; releases and "What's new" come from it                                                                                                                                                                                               |
| `source: "self"`            | the app updates itself: no latest version, no Update button                                                                                                                                                                                                        |
| `installUrl`, `installHint` | for an app the hub can't install itself                                                                                                                                                                                                                            |
| `win`                       | Windows: `exe` (release asset and program name), `folder` (install folder), `data` (settings folder under `%APPDATA%`), `zip` (the release is the whole folder zipped), `service` (a Windows service: not stopped or moved from here). `null`: no Windows version. |
| `linux`                     | Linux: `file` (the AppImage, kept in `~/Applications`), `data` (settings folder), `home: "share"` (settings in `~/.local/share` instead of `~/.config`)                                                                                                            |
| `android`                   | Android: `package` (application id) and `apk` (release asset). `false` or missing: no Android version.                                                                                                                                                             |

## `admin-can.json`

`{ "<key>": ["what it can do only as administrator", …] }`. Shown in the "Run as administrator" pop-up (Windows). An app that isn't listed gains nothing from it: its card shows no switch.

## Adding an app

1. Add the entry to [catalog.json](../static/catalog.json).
2. Add its icon as `apps/app-store/svelte-app/src/lib/assets/apps/<key>.png` (inlined into the page; also copied to `page/apps/` for the tray menu and Linux app menu).
3. If it gains something from admin rights, add its lines to [admin-can.json](../static/admin-can.json).
4. If it has an Android version, add its `package` to `<queries>` in [AndroidManifest.xml](../../android/app/src/main/AndroidManifest.xml), or the hub can't see its installed version (Android package visibility, see [updates.md](../../android/docs/updates.md)).
5. If you add a field, change [src/lib/contract/catalog.ts](../src/lib/contract/catalog.ts) and this file.
