# aGoldenHub

[![Tests](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/viilima/agoldenhub-public/badges/tests.json)](https://github.com/viilima/agoldenhub-public/actions/workflows/badges.yml)
[![Coverage](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/viilima/agoldenhub-public/badges/coverage.json)](https://github.com/viilima/agoldenhub-public/actions/workflows/badges.yml)
[![Benchmarks](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/viilima/agoldenhub-public/badges/benchmarks.json)](https://github.com/viilima/agoldenhub-public/blob/badges/benchmarks.md)
[![CodeQL](https://github.com/viilima/agoldenhub-public/actions/workflows/codeql.yml/badge.svg)](https://github.com/viilima/agoldenhub-public/actions/workflows/codeql.yml)

All the aGolden apps in one place, on Windows, Linux and Android: what's installed on this device, which version, the newest version, and one click to install, open, update or uninstall any of them.

Free and open source. The downloads are built from the code in this repository by GitHub, and you can check that yourself (see [Checking it yourself](#checking-it-yourself)).

## Special thanks

- **Leyley** ([@blankedblaze-a11y](https://github.com/blankedblaze-a11y)): human brain, testing & ideas
- **ryuuko-kryoto** ([@ryuuko-kryoto](https://github.com/ryuuko-kryoto)): human brain, testing & ideas
- **licorecoil** ([@licorecoil](https://github.com/licorecoil)): human brain, testing & ideas
- **paranoid.K** ([@ParanoidKryoTo](https://github.com/ParanoidKryoTo)): human brain, testing & ideas

## Preview

<table>
<tr><td align="center" valign="top"><a href="docs/screenshots/hub-apps-dark.png"><img src="docs/screenshots/hub-apps-dark.png" width="420" alt="Your apps"></a><br><b>Your apps</b></td><td align="center" valign="top"><a href="docs/screenshots/hub-apps-light.png"><img src="docs/screenshots/hub-apps-light.png" width="420" alt="Light theme"></a><br><b>Light theme</b></td></tr>
<tr><td align="center" valign="top"><a href="docs/screenshots/hub-settings-dark.png"><img src="docs/screenshots/hub-settings-dark.png" width="420" alt="Settings"></a><br><b>Settings</b></td><td align="center" valign="top"><a href="docs/screenshots/hub-phone-amoled.png"><img src="docs/screenshots/hub-phone-amoled.png" width="220" alt="On Android (AMOLED)"></a><br><b>On Android (AMOLED)</b></td></tr>
</table>

<sub>The screenshots are the app's own interface made from this code (the small _Web_ / _Android_ label next to its name is the preview mode they were taken in). The apps, versions and paths shown are made up (`C:\Users\You\…`).</sub>

Screenshots of every other aGolden app: [docs/README.md](docs/README.md).

## First start

The first time you open it (and once after an update), a short **Start setup** goes through every setting, one screen at a time. Nothing changes unless you change it; **Skip the start setup** leaves everything as it is, and Settings → Start setup → **Run the start setup again** shows it again. **Ask before quitting** (Settings, off) makes the X and Quit ask first.

## What it does

- **Every aGolden app in one list:** [aGoldenTimer](https://github.com/SirGoldenTaco/agoldentimer-public), [aGoldenSpecs](https://github.com/SirGoldenTaco/agoldenspecs-public), [aGoldenNoise](https://github.com/SirGoldenTaco/agoldennoise-public) and [aGoldenMeme](https://github.com/SirGoldenTaco/agoldenmeme-public), plus [aGoldenDiagnose](https://github.com/SirGoldenTaco/agoldendiagnose-app), [aGoldenFinder](https://github.com/SirGoldenTaco/agoldenfinder-public), [aGoldenReaction](https://github.com/SirGoldenTaco/agoldenreaction-public), [aGoldenEditor](https://github.com/SirGoldenTaco/agoldeneditor-public), [aGoldenConverter](https://github.com/SirGoldenTaco/agoldenconverter-public), [aGoldenGIF](https://github.com/SirGoldenTaco/agoldengif-public), [aGoldenCapture](https://github.com/SirGoldenTaco/agoldencapture-public) and [aGoldenStorage](https://github.com/SirGoldenTaco/agoldenstorage-public) on Windows and Linux, with the version you have and the newest one.
- **One click:** Install, Open, Update, Uninstall, and a link to each app's GitHub page. On Windows and Linux, **Open folder** and **Files** on an installed app's card open the folder it's installed in and its files folder.
- **Search and views:** a search box (names and descriptions; **Esc** clears it) and four views: **Cards**, **Grid**, **List** and **Tiles** (also in Settings → Display; kept on this device). In **Tiles**, a click opens the app's details as a pop-up (**✕**, **Esc** or a click outside closes it).
- **First start:** until aGoldenHub has asked GitHub once, a line says _Press Check for updates to see what you can install_ (Android: _Pull down…_). Nothing is asked by itself.
- **The tiles at the top** (one click opens an installed app): the apps running now first (gold outline), then the most recently used, then the rest; an app you open moves right after the running ones at once. "Most recently used" is only what this computer already shows: the date each app last saved where its window was (its own `window.json` / `tray.json`, only read), the apps opened from aGoldenHub since it started (kept in memory, not saved), and, only with _Sort my apps by how much I use them_ on, the apps opened from here before and the app whose window was last in front.
- **Opening an app:** its tile or button pulses gold and says **Starting…** until it's running, then **aGoldenX is open**. Not running 15 seconds later, or No in Windows' administrator prompt: it says so (_didn't start_, _Cancelled in Windows' prompt_). Only this PC is asked which programs run; nothing goes online.
- **Check for updates:** checks every app at once (Windows: the button at the top; Android: pull down) and shows what it found, with **Update all** and **Later**. Nothing downloads until you press **Update all** or an app's own **Update**, unless you turn on _Install right away when I press Check for updates_ (Settings → Updates, off).
- **Every download is checked:** its SHA-256 must match the one GitHub lists for that release, or it isn't installed.
- **Where apps go (Windows):** in your own Windows account's folder, `C:\Users\<you>\aGolden\<app>`, and each app saves its files beside itself, in `C:\Users\<you>\aGolden\<app>\Files`. Only your account can open it (like the rest of your user folder), so each account on a shared PC has its own. **Settings → Install new apps in** picks another folder. A folder you pick keeps its own permissions: one made right on a drive (`C:\`, `D:\`) can be opened by every account on the PC, so if aGoldenHub finds it new and empty there, it opens it to your account only (with Windows' own `icacls.exe`). An existing folder you pick that other accounts can open leaves your apps and their files open to them too. Apps already installed elsewhere (for example `%LOCALAPPDATA%\Programs`, from earlier versions) stay and are updated there. Uninstalling from here never deletes an app's **Files** folder.
- **[aGoldenDiagnose](https://github.com/SirGoldenTaco/agoldendiagnose-app) on Windows** comes as a zip of its whole folder: it's unpacked into its own folder (with Windows' own `tar.exe`); its settings and reports, kept elsewhere, aren't touched.
- **On Linux:** apps go into `~/Applications` (your own folder, no administrator rights). Optional (off): _Add apps to the app menu_ (one small `.desktop` file per app in `~/.local/share/applications`).
- **Update notifications (optional):** off until you turn on _Tell me about updates_; checked a few times a day, on Windows from the tray.
- **✨ What's new (optional):** with your own Claude API key: what changed in an update, in plain words.
- **Sort my apps by how much I use them (optional, off):** notes which app is in front while aGoldenHub runs and which apps you open from here, on this PC only, to put the ones you use most first (see _What it touches_). **Off: nothing is noted**, and what was noted before is forgotten; the list stays alphabetical and the tiles at the top work as described above.
- **Run as administrator (optional, Windows, off, per app):** only on the apps that gain something from it; the others say **Nothing gained from admin!** instead. Turning it on first opens aGoldenHub's own pop-up: **As administrator, <app> can also:** with that app's list, then what it means (full access to the PC, Windows asks every time). Only **Turn it on** turns it on (**Cancel**, **✕** and **Esc** leave it off). Then aGoldenHub opens that app through its own helper with Windows' _Run as administrator_ prompt, every time; **No** leaves it closed. Only when opened from aGoldenHub. Turn it on only for an app that really needs it.

  | App                                                                      | As administrator it can also                                                                                                                                                                                                                                                                                  |
  | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | [aGoldenStorage](https://github.com/SirGoldenTaco/agoldenstorage-public) | Fast drive reading (a whole NTFS drive's file table, for Space and Find); cleaning Windows' temporary files, Windows Update downloads, the Delivery Optimization cache, the full memory dump, NVIDIA driver installer leftovers and Windows' old setup logs; reading the folders only administrators can open |
  | [aGoldenCapture](https://github.com/SirGoldenTaco/agoldencapture-public) | Scrolling capture on windows of programs that run as administrator; their full name when captures are sorted by program                                                                                                                                                                                       |
  | [aGoldenDiagnose](https://github.com/SirGoldenTaco/agoldendiagnose-app)  | Crash dumps on or off for a game, the check's drive health and the network card fixes, without Windows asking each time                                                                                                                                                                                       |
  | Every other app                                                          | Nothing gained from admin!                                                                                                                                                                                                                                                                                    |

- **Root on Android (optional, off):** _Install without asking_ installs without Android's prompt; _Update my apps automatically_ keeps your apps up to date in the background. Apart from _Install right away_ (for checks you start), it's the only way updates ever install by themselves.
- **Start-menu shortcuts (optional, off, Windows):** _Add a Start-menu shortcut when installing an app_. Off: open your apps from the Hub with **Open**.
- **Clean uninstall:** removes the app, its Start-menu shortcut (if there is one) and its "start with Windows" entry; _Also delete its settings and saved data_ is a separate box that starts unticked. (It deletes the app's settings folder in `%APPDATA%`; the app's **Files** folder and files it saved elsewhere, like [aGoldenDiagnose](https://github.com/SirGoldenTaco/agoldendiagnose-app)'s reports or your saved memes, always stay.) ⚠️ That box can't be undone: it deletes what the app keeps there, for example [aGoldenMeme](https://github.com/SirGoldenTaco/agoldenmeme-public)'s drafts and My memes, [aGoldenTimer](https://github.com/SirGoldenTaco/agoldentimer-public)'s timers and alarms, or [aGoldenStorage](https://github.com/SirGoldenTaco/agoldenstorage-public)'s saved scans.
- **Your look:** Light, Dark and AMOLED themes, text size; minimize / close to the system tray and _Start with Windows_ (Linux: _Start when I sign in_), all off. On Linux the tray icon needs AppIndicator support (on GNOME, an extension).

**Everything starts off.** Every switch in Settings is off the first time you open it, and the app doesn't go online until you press something. The theme follows your device's light / dark setting until you pick one.

## Download and run

### Windows 10 / 11 (64-bit)

1. Download **`aGoldenHub.exe`** from the [latest release](https://github.com/viilima/agoldenhub-public/releases/latest).
2. Run it. Nothing to install.
3. The file isn't code-signed (that costs money every year), so Windows may say _"Windows protected your PC"_: click **More info → Run anyway**. To be sure the file is really built from this code, see [Checking it yourself](#checking-it-yourself).

### Linux (64-bit)

1. Download **`aGoldenHub.AppImage`** from the [latest release](https://github.com/viilima/agoldenhub-public/releases/latest).
2. Make it runnable: right-click → Properties → _Allow executing file as program_, or `chmod +x aGoldenHub.AppImage`.
3. Open it. Nothing to install, no administrator rights. Keep it anywhere, for example in `~/Applications` with the apps it installs. If it doesn't open, start it from a terminal to see why; some systems need FUSE 2 for AppImages (Ubuntu 24.04 or newer: `sudo apt install libfuse2t64`).

### Android 10 or newer

1. Download **`aGoldenHub.apk`** from the [latest release](https://github.com/viilima/agoldenhub-public/releases/latest) on your phone.
2. Open it and allow your browser to install apps when Android asks.
3. Install. Updates come from this repo only.

## What it touches on your PC

### Windows

|                          |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Reads**                | Only if _Sort my apps by how much I use them_ is on: the name of the program in front, every 30 s (only time in aGolden apps is counted). The list of running programs (to show which aGolden apps are open). Desktop, Downloads and Documents, one folder deep, looking only for the aGolden apps' `.exe` names. The version stamped in those `.exe` files. The date (only the date) of each aGolden app's own `window.json` / `tray.json`, for the order of the tiles.                             |
| **Writes**               | `%APPDATA%\aGoldenHub` (its list, settings, the apps you set to _Run as administrator_, your Claude key if you add one, and, **only with usage sorting on**, which apps you opened from here and minutes per day in each aGolden app for 60 days; with it off, nothing about use is kept and what an earlier version kept is deleted). Apps it installs go in `C:\Users\<you>\aGolden\<App>` (or the folder in _Install new apps in_); shortcuts in _Start menu → aGolden_ only if you turn that on. |
| **Changes to Windows**   | Only if you turn on _Start with Windows_: one entry in your user's startup list. Uninstalling an app removes that app's own startup entry and shortcut. Only if you pick a new, empty folder right on a drive in _Install new apps in_: its permissions are set to your account only (`icacls.exe`).                                                                                                                                                                                                 |
| **Programs it starts**   | The apps you open. Its own helper `aghelper.exe` (lists running programs, closes an app, and, only with _Run as administrator_ on for that app, opens it through Windows' _Run as administrator_ prompt). `tar.exe` (unpacks [aGoldenDiagnose](https://github.com/SirGoldenTaco/agoldendiagnose-app)). `icacls.exe` (only for a new folder on a drive, as above).                                                                                                                                    |
| **Administrator rights** | aGoldenHub never asks for them itself. _Run as administrator_ (off, per app) opens that one app through Windows' own prompt, every time.                                                                                                                                                                                                                                                                                                                                                             |

### Linux

|                            |                                                                                                                                                                                                                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Reads**                  | Only if _Sort my apps by how much I use them_ is on: the name of the program in front, every 30 s. The list of running programs (to show which aGolden apps are open). `~/Applications`, Desktop, Downloads and Documents, one folder deep, looking only for the aGolden apps' `.AppImage` names. |
| **Writes**                 | `~/.config/aGoldenHub` (its list, settings, your Claude key if you add one, and, only with usage sorting on, minutes per day in each aGolden app for 60 days). Apps it installs go in `~/Applications`; app-menu entries in `~/.local/share/applications` only if you turn that on.               |
| **Changes to your system** | Only if you turn on _Start when I sign in_: one file in `~/.config/autostart`, removed when you turn it off.                                                                                                                                                                                      |
| **Administrator rights**   | Never asked for.                                                                                                                                                                                                                                                                                  |

### Android

|                     |                                                                                                                                                                                                                                                                                                                 |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Reads**           | Which aGolden apps are installed. How long each was used, only if you grant _Usage access_ in Android's settings.                                                                                                                                                                                               |
| **Writes**          | Its own private storage, and the downloaded `.apk` while installing.                                                                                                                                                                                                                                            |
| **Permissions**     | Internet; install and uninstall apps (Android asks each time); notifications (asked only when you turn on _Tell me about updates_); run at startup and background jobs (only for notifications or root _Update automatically_); Usage access (only if you grant it). It can only see the 4 aGolden public apps. |
| **Root (optional)** | Only if you allow it in your root manager: installs updates with `pm install` so Android doesn't ask each time.                                                                                                                                                                                                 |

## What it sends over the internet

**By itself:** nothing. It only checks when you press _Check for updates_ (Windows and Linux) or pull down (Android), or a few times a day if you turn on _Tell me about updates_. Nothing installs by itself, except: right after a check you started, if _Install right away when I press Check for updates_ is on; and on Android with root and _Update my apps automatically_ on.

- **On Windows,** the built-in spell checker is off, so no spelling dictionary is downloaded when the app opens.

Everything else happens only when you use the feature:

- **Update checks:** `api.github.com`: which release is newest for each aGolden public repo (the `agolden…-public` repos, and `agoldendiagnose-app` on Windows). No account, no token.
- **Install / Update / Update all:** downloads that app's `.exe`, `.zip` ([aGoldenDiagnose](https://github.com/SirGoldenTaco/agoldendiagnose-app)), `.AppImage` or `.apk` from its GitHub release, only when you press it (or right after a check you started, if _Install right away_ is on). Its SHA-256 is checked against GitHub's before it's used.
- **✨ What's new (optional):** gets the list of changes (commit messages) between your version and the newest from GitHub, and sends it to `api.anthropic.com` with your own Claude API key.

That's the complete list of addresses in the code. There's no account, no ads, no analytics and no log server. A Claude API key, if you add one, stays on your device and goes only to `api.anthropic.com` (each answer costs a few cents on your own Claude Console account).

## Checking it yourself

- **The code:** everything the app runs is in this repo (a Turborepo monorepo: `apps/app-store/svelte-app/` for the screen, built with SvelteKit and shared by all three; `packages/desktop/` for the Windows and Linux app's code, `apps/app-store/windows/` and `apps/app-store/linux-appimage/` to package it; `apps/app-store/android/` for Android).
- **Built by GitHub:** every release is made by GitHub Actions from this code ([`.github/workflows/release.yml`](.github/workflows/release.yml)), on GitHub's own machines; nothing is uploaded by hand. Each release names the commit and links to the exact build.
- **Signed attestations:** GitHub signs a record of which build made each file. With the [GitHub CLI](https://cli.github.com):
  ```
  gh attestation verify aGoldenHub.exe -R viilima/agoldenhub-public
  gh attestation verify aGoldenHub.apk -R viilima/agoldenhub-public
  gh attestation verify aGoldenHub.AppImage -R viilima/agoldenhub-public
  ```
- **SHA-256 and VirusTotal:** every release lists each file's SHA-256 and links its VirusTotal scan (about 70 antivirus engines).
- **Antivirus warnings:** a few antivirus engines may flag the Windows `.exe` because it downloads and installs other apps and updates itself. Its build attestation and SHA-256 above show it is exactly the file GitHub built from this code. The false positive has been reported.
- **No log server:** the app has no address to send logs or reports to.
- **The Android signing key** belongs to the aGolden public editions only; its certificate names no person (`CN=aGolden public edition`).
- **Build it yourself:** fork the repo and run the _Build apps_ workflow, or on your PC:

  Windows (Node.js 22):

  ```
  npm install
  npm run dist
  ```

  Linux (Node.js 22):

  ```
  npm install
  npm run dist:linux
  ```

  Android (Node.js 22, JDK 17, Android SDK, Gradle 9.6 or newer):

  ```
  npm install
  npm run apk
  ```

## Removing it

> ⚠️ **Reset the app** and **Uninstall and delete its settings** can't be undone: they delete where it found your apps, its update log, its settings and your Claude key if you added one. Plain **Uninstall** keeps them, so you get them back if you install the app again.

**From the app:** Settings → **Danger zone** (dark red, folded until you open it). Press a button 3 times, then the app asks once more and shows what will be deleted; nothing happens unless you say Yes. **Reset the app** deletes its settings and opens it again; **Uninstall** removes the app's own file (or, in an unzipped copy, only the files on its own list that are still exactly as built: same name, size and SHA-256), its Start menu shortcuts and starting with Windows; **Uninstall and delete its settings** does both. Folders go only if nothing else is left in them. One plain, visible command window does what only works once the app has closed. Files you saved with it always stay. On Android, Uninstall opens Android's own uninstall screen.

**By hand:**

**Windows:** Close it (also from the tray), delete `aGoldenHub.exe`, then delete `%APPDATA%\aGoldenHub` and the _Start menu → aGolden_ folder if you want its settings and shortcuts gone. **Update all** updates aGoldenHub itself last. Settings has an update log (last 500 lines, **Clear the log**). Apps it installed stay until you uninstall them (from the Hub, or by deleting `%LOCALAPPDATA%\Programs\<App>`).

**Linux:** Close it (also from the tray) and delete `aGoldenHub.AppImage`, then `~/.config/aGoldenHub` if you want its settings gone. Apps it installed stay in `~/Applications` until you uninstall them. If you turned on _Start when I sign in_, turn it off first (or delete its file in `~/.config/autostart`).

**Android:** uninstall it like any app (long-press its icon → Uninstall); its data goes with it.

## Notes

- Windows 10 / 11 (64-bit), Linux (64-bit) and Android 10 or newer.
- Usage sorting is off until you turn it on; on Android it also needs _Usage access_.
- A hobby project, provided as is, without warranty.
- Found a bug? [Open an issue](../../issues/new/choose) (keep personal details out of it). A security problem? See [SECURITY.md](.github/SECURITY.md).

## What changed

See [CHANGELOG.md](CHANGELOG.md). Each release also lists the files changed since the one before, with a link to the line-by-line comparison.

## Licence

[MIT](LICENSE).

## About

All the aGolden apps in one place, on Windows, Linux and Android: what's installed, which version, what's new, and one click to install, open, update or uninstall them. No account, no tracking.
