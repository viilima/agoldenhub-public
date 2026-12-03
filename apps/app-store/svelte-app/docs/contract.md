# Status contract

What both hosts answer to the page's `status` call, and how the page reads it. The types and the parser are in [src/lib/contract/contract.ts](../src/lib/contract/contract.ts); the page imports them from `#lib/contract/index.js`, packages/desktop as types only from `@agoldenhub/app-store-svelte-app/contract` (the `exports` entry in [package.json](../package.json): nothing of the page runs in the desktop app). How the call travels (desktop IPC, Android `HUBA`) is in [host-bridge.md](host-bridge.md).

| Side    | Builds the answer                                                                                                |
| ------- | ---------------------------------------------------------------------------------------------------------------- |
| Desktop | [packages/desktop/src/core/status.ts](../../../../packages/desktop/src/core/status.ts), typed as `DesktopStatus` |
| Android | `Hub.status` in [Hub.java](../../android/app/src/main/java/com/agolden/hub/Hub.java), plain JSON                 |
| Page    | `parseHubInfo` → `HubInfo`, stored by `hub.receive` ([state.md](state.md))                                       |

## Parsing

The answer arrives as `unknown`. `parseHubInfo(raw)` returns `null` when it isn't an object, otherwise a complete `HubInfo`: a missing or wrongly typed field becomes `''`, `false`, `0` or `[]`; an unknown `platform` becomes `''`; an app without a string `key` is dropped; `platforms` other than `both` / `windows` reads as `android`. So a host may leave out any field it has no value for, and the page still gets every field.

The page saves the last parsed answer in `localStorage` (`hub.last`) and shows it on the next start until the fresh answer replaces it.

## `HubInfo`

| Field                                           | Desktop                                                | Android                      |
| ----------------------------------------------- | ------------------------------------------------------ | ---------------------------- |
| `platform`                                      | `'windows'` / `'linux'`                                | `'android'`                  |
| `version`                                       | `app.getVersion()`                                     | `BuildConfig.VERSION_NAME`   |
| `hasToken`                                      | a GitHub token came with the build                     | same                         |
| `checkedAt`                                     | ms of the last GitHub check, `0` never                 | same                         |
| `notify`                                        | "Tell me about updates"                                | same                         |
| `useTrack`, `shortcut`, `startup`               | Settings switches                                      | not sent                     |
| `menu`                                          | Linux: "Add apps to the app menu"                      | not sent                     |
| `installDir`, `installCustom`, `installDefault` | Windows install folder (`installDir` is `''` on Linux) | not sent                     |
| `root`, `auto`                                  | not sent (`DesktopStatus` omits them)                  | root installs, auto-update   |
| `apps`                                          | one `AppEntry` per `catalog.json` entry                | one per entry with `android` |

`BooleanSetting` names the switches the page sends back through the `settings` call (`notify`, `startup`, `useTrack`, `shortcut`, `menu`, `root`, `auto`).

## `AppEntry`

| Field                                 | Meaning                                                                        | Android          |
| ------------------------------------- | ------------------------------------------------------------------------------ | ---------------- |
| `key`, `name`, `icon`, `desc`, `repo` | copied from [catalog.json](catalog.md)                                         | sent             |
| `platforms`                           | `'both'` (desktop and Android), `'windows'` (desktop only), `'android'`        | sent             |
| `onlyOn`                              | `"Windows and Linux only"`-style label, `''` when not needed                   | not sent         |
| `here`                                | this device has a version of it                                                | always `true`    |
| `installed`, `path`, `version`        | found on this device, where, which version (tidied: `1.2`)                     | no `path`        |
| `latest`, `latestError`               | newest GitHub release, or why it couldn't be read; `''` for self-updating apps | sent             |
| `selfUpdates`                         | catalog `source: "self"`: the app updates itself, the hub never offers it      | always `false`   |
| `updatable`                           | see below                                                                      | sent             |
| `installUrl`, `installHint`           | from the catalog, for apps the hub can't install itself                        | `''`             |
| `fixedPlace`, `service`               | can't be moved / stopped from here (Windows services, the hub itself)          | not sent         |
| `use`, `last`                         | usage score and last-opened time (ms) for sorting                              | `use` only       |
| `running`                             | a process of it is running                                                     | sent (root only) |
| `admin`, `adminCan`                   | "Run as administrator" is on; what it gains ([admin-can.json](catalog.md))     | not sent         |

## `updatable`

The host decides; the page never compares versions. It only reads `app.updatable` (for the "Update available" status, the update count and "Update all").

- Desktop: `needsUpdate(entry)` in [core/updatable.ts](../../../../packages/desktop/src/core/updatable.ts) (with `compareVersions` from [@agoldenhub/types](../../../../packages/types/README.md)): `here && installed && !selfUpdates && latest && version && compareVersions(latest, version) > 0`.
- Android: `installed && latest !== '' && Versions.cmp(latest, version) > 0` (Android apps never update themselves and are always `here`).

Both compare the same way: a leading `v` is ignored, parts are compared as numbers, missing parts count as `0` (`1.2` equals `1.2.0`).

## Other shapes

- `InstallProgress` `{ pct, text }`: what `window.hubProgress(key, pct, text)` delivers during an install or uninstall.
- `InstallResult` `{ ok, skipped?, note }`: the answer to `install`.

## Changing the contract

One change touches all of these, in the same commit:

1. the types and `parseApp` / `parseHubInfo` in [src/lib/contract/contract.ts](../src/lib/contract/contract.ts);
2. the desktop answer in [core/status.ts](../../../../packages/desktop/src/core/status.ts);
3. the Android answer in `Hub.status` ([Hub.java](../../android/app/src/main/java/com/agolden/hub/Hub.java)), or a note in the tables above that Android leaves it out;
4. this file.
