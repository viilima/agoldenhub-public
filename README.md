# aGoldenHub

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

<sub>The screenshots are the app's own interface made from this code (the small *Web* / *Android* label next to its name is the preview mode they were taken in). The apps, versions and paths shown are made up (`C:\Users\You\…`).</sub>

## First start

The first time you open it (and once after an update), a short **Start setup** goes through every setting, one screen at a time. Nothing changes unless you change it; **Skip the start setup** leaves everything as it is, and Settings → Start setup → **Run the start setup again** shows it again. **Ask before quitting** (Settings, off) makes the X and Quit ask first.

## What it does

- **Every aGolden app in one list:** [aGoldenTimer](https://github.com/SirGoldenTaco/agoldentimer-public), [aGoldenSpecs](https://github.com/SirGoldenTaco/agoldenspecs-public), [aGoldenNoise](https://github.com/SirGoldenTaco/agoldennoise-public) and [aGoldenMeme](https://github.com/SirGoldenTaco/agoldenmeme-public), plus [aGoldenDiagnose](https://github.com/SirGoldenTaco/agoldendiagnose-app), [aGoldenFinder](https://github.com/SirGoldenTaco/agoldenfinder-public), [aGoldenReaction](https://github.com/SirGoldenTaco/agoldenreaction-public), [aGoldenEditor](https://github.com/SirGoldenTaco/agoldeneditor-public), [aGoldenConverter](https://github.com/SirGoldenTaco/agoldenconverter-public), [aGoldenGIF](https://github.com/SirGoldenTaco/agoldengif-public), [aGoldenCapture](https://github.com/SirGoldenTaco/agoldencapture-public) and [aGoldenStorage](https://github.com/SirGoldenTaco/agoldenstorage-public) on Windows and Linux, with the version you have and the newest one.
- **One click:** Install, Open, Update, Uninstall, and a link to each app's GitHub page. On Windows and Linux, **Open folder** and **Files** on an installed app's card open the folder it's installed in and its files folder.
- **Search and views:** a search box (names and descriptions; **Esc** clears it) and four views: **Cards**, **Grid**, **List** and **Tiles** (also in Settings → Display; kept on this device). In **Tiles**, a click opens the app's details as a pop-up (**✕**, **Esc** or a click outside closes it).
- **First start:** until aGoldenHub has asked GitHub once, a line says *Press Check for updates to see what you can install* (Android: *Pull down…*). Nothing is asked by itself.
- **The tiles at the top** (one click opens an installed app): the apps running now first (gold outline), then the most recently used, then the rest; an app you open moves right after the running ones at once. "Most recently used" is only what this computer already shows: the date each app last saved where its window was (its own `window.json` / `tray.json`, only read), the apps opened from aGoldenHub since it started (kept in memory, not saved), and, only with *Sort my apps by how much I use them* on, the apps opened from here before and the app whose window was last in front.
- **Opening an app:** its tile or button pulses gold and says **aGoldenX is opening!** until it's running (an app that was already running is brought to the front and says **aGoldenX is open**). Not running 15 seconds later, or No in Windows' administrator prompt: it says so (*didn't start*, *Cancelled in Windows' prompt*). Only this PC is asked which programs run; nothing goes online.
- **Check for updates:** checks every app at once (Windows: the button at the top; Android: pull down) and shows what it found, with **Update all** and **Later**. Nothing downloads until you press **Update all** or an app's own **Update**, unless you turn on *Install right away when I press Check for updates* (Settings → Updates, off).
- **Every download is checked:** its SHA-256 must match the one GitHub lists for that release, or it isn't installed.
- **Where apps go (Windows):** **Install** asks where first (Windows; on Linux apps go into `~/Applications`, each keeping its settings and files in `~/aGolden/<app>`): by default your own Windows account's folder, `C:\Users\<you>\aGolden\<app>` (the app's .exe there, its `Settings` and `Files` beside it), or **Choose another folder…**, with an unticked box *Put a shortcut on my desktop* (your last choice is remembered). Only your account can open `C:\Users\<you>\aGolden` (like the rest of your user folder), so each account on a shared PC has its own. **Settings → Install new apps in** picks the default folder. A folder you pick keeps its own permissions: one made right on a drive (`C:\`, `D:\`) can be opened by every account on the PC, so if aGoldenHub finds it new and empty there, it opens it to your account only (with Windows' own `icacls.exe`). An existing folder you pick that other accounts can open leaves your apps and their files open to them too. Apps already installed elsewhere (for example `%LOCALAPPDATA%\Programs`, from earlier versions) stay and are updated there.
- **Move to its own folder:** an app whose .exe sits somewhere else shows **Move to its own folder**: only when you press it (and say yes in a pop-up that shows **From** and **To**), its .exe goes to `C:\Users\<you>\aGolden\<app>`, its shortcuts and "start with Windows" follow, and its old folder goes if it's empty. aGoldenHub can do the same for itself (it then restarts from the new folder). No .exe moves without that yes.
- **No command window for other apps:** installing or updating another app, aGoldenHub copies the new .exe itself (nothing else is started). Only updating aGoldenHub itself shows a small command window for a few seconds (Windows' own command prompt puts the new aGoldenHub.exe in place after it closes, then opens it again); its pop-up says so first.
- **[aGoldenDiagnose](https://github.com/SirGoldenTaco/agoldendiagnose-app)** is one .exe on Windows, like the others.
- **On Linux:** apps go into `~/Applications` (your own folder, no administrator rights). Optional (off): *Add apps to the app menu* (one small `.desktop` file per app in `~/.local/share/applications`).
- **Update notifications (optional):** off until you turn on *Tell me about updates*; checked a few times a day, on Windows from the tray.
- **✨ What's new (optional):** with your own Claude API key: what changed in an update, in plain words.
- **Sort my apps by how much I use them (optional, off):** notes which app is in front while aGoldenHub runs and which apps you open from here, on this PC only, to put the ones you use most first (see *What it touches*). **Off: nothing is noted**, and what was noted before is forgotten; the list stays alphabetical and the tiles at the top work as described above.
- **Run as administrator (optional, Windows, off, per app):** only on the apps that gain something from it; the others say **Nothing gained from admin!** instead. Turning it on first opens aGoldenHub's own pop-up: **As administrator, <app> can also:** with that app's list, then what it means (full access to the PC, Windows asks every time). Only **Turn it on** turns it on (**Cancel**, **✕** and **Esc** leave it off). Then aGoldenHub opens that app through its own helper with Windows' *Run as administrator* prompt, every time; **No** leaves it closed. Only when opened from aGoldenHub. Uninstalling an app clears it, and a new install starts without it. Turn it on only for an app that really needs it.

  | App | As administrator it can also |
  |---|---|
  | [aGoldenStorage](https://github.com/SirGoldenTaco/agoldenstorage-public) | Fast drive reading (a whole NTFS drive's file table, for Space and Find); cleaning Windows' temporary files, Windows Update downloads, the Delivery Optimization cache, the full memory dump, NVIDIA driver installer leftovers and Windows' old setup logs; reading the folders only administrators can open |
  | [aGoldenCapture](https://github.com/SirGoldenTaco/agoldencapture-public) | Scrolling capture on windows of programs that run as administrator; their full name when captures are sorted by program |
  | [aGoldenDiagnose](https://github.com/SirGoldenTaco/agoldendiagnose-app) | Crash dumps on or off for a game, the check's drive health and the network card fixes, without Windows asking each time |
  | Every other app | Nothing gained from admin! |

- **Root on Android (optional, off):** *Install without asking* installs without Android's prompt; *Update my apps automatically* keeps your apps up to date in the background. Apart from *Install right away* (for checks you start), it's the only way updates ever install by themselves.
- **Start-menu shortcuts (optional, off, Windows):** *Add a Start-menu shortcut when installing an app*. Off: open your apps from the Hub with **Open**.
- **Clean uninstall:** removes the app's .exe, its `Settings` and helper programs (`bin`), its Start-menu and desktop shortcuts and its "start with Windows" entry. Its saved **Files** stay unless you tick *Also delete my saved files (N files, X MB)* (unticked, shown only when there are saved files); files it saved in a folder you picked always stay. ⚠️ Uninstalling can't be undone: it deletes what the app keeps in its settings, for example [aGoldenMeme](https://github.com/SirGoldenTaco/agoldenmeme-public)'s drafts and My memes, [aGoldenTimer](https://github.com/SirGoldenTaco/agoldentimer-public)'s timers and alarms, or [aGoldenStorage](https://github.com/SirGoldenTaco/agoldenstorage-public)'s saved scans.
- **Your look:** Light, Dark and AMOLED themes, text size; minimize / close to the system tray and *Start with Windows* (Linux: *Start when I sign in*), all off. On Linux the tray icon needs AppIndicator support (on GNOME, an extension).

**Everything starts off.** Every switch in Settings is off the first time you open it, and the app doesn't go online until you press something. The theme follows your device's light / dark setting until you pick one.

## Download and run

### Windows 10 / 11 (64-bit)
1. Download **`aGoldenHub.exe`** from the [latest release](https://github.com/SirGoldenTaco/agoldenhub-public/releases/latest).
2. Run it. Nothing to install.
3. The file isn't code-signed (that costs money every year), so Windows may say *"Windows protected your PC"*: click **More info → Run anyway**. To be sure the file is really built from this code, see [Checking it yourself](#checking-it-yourself).

### Linux (64-bit)
1. Download **`aGoldenHub.AppImage`** from the [latest release](https://github.com/SirGoldenTaco/agoldenhub-public/releases/latest).
2. Make it runnable: right-click → Properties → *Allow executing file as program*, or `chmod +x aGoldenHub.AppImage`.
3. Open it. Nothing to install, no administrator rights. Keep it anywhere, for example in `~/Applications` with the apps it installs. If it doesn't open, start it from a terminal to see why; some systems need FUSE 2 for AppImages (Ubuntu 24.04 or newer: `sudo apt install libfuse2t64`).

### Android 10 or newer
1. Download **`aGoldenHub.apk`** from the [latest release](https://github.com/SirGoldenTaco/agoldenhub-public/releases/latest) on your phone.
2. Open it and allow your browser to install apps when Android asks.
3. Install. Updates come from this repo only.

The .exe and the AppImage run from any folder you put them in, and you can move them any time: what the app keeps is in
its own folder (see [Where it keeps things](#where-it-keeps-things)), never next to it.

## Where it keeps things

- **Windows:** everything the app keeps is in one folder of your own Windows account, `C:\Users\<you>\aGolden\aGoldenHub`:
  `Settings` (its list, settings, update log, the apps you set to *Run as administrator*, your install-folder and desktop-shortcut choices, your Claude key if you add one, and usage data only with usage sorting on) and, if the app needs a helper program, `bin` (checked against its
  SHA-256 before every start; nothing is run from a temporary folder). Only your account can open it, so each account
  on a shared PC has its own.
- **Linux:** the same, in `~/aGolden/aGoldenHub`.
- **Android:** settings and keys stay inside the app.
- **The .exe (or AppImage) can sit in any folder** and you can move it any time: nothing depends on where it is. It never
  moves by itself.
- **Coming from an earlier version:** its settings are moved here once from `%APPDATA%\aGoldenHub` (Linux `~/.config/aGoldenHub`);
  the old folder is removed only after the copy is checked. A files folder an earlier version used that still holds
  files keeps being used (nothing moves by itself).
- **Keys (your Claude API key) are kept encrypted:** on Windows with Windows' own protection for your account (DPAPI), on Linux in the
  system keyring (without a keyring: only while the app runs, so you enter it again next time), on Android in the Android Keystore.
  One an earlier version kept in plain text is encrypted the first time it's read.

## What it touches on your PC

### Windows
| | |
|---|---|
| **Reads** | Only if *Sort my apps by how much I use them* is on: the name of the program in front, every 30 s (only time in aGolden apps is counted). The list of running programs (to show which aGolden apps are open). Desktop, Downloads and Documents, one folder deep, looking only for the aGolden apps' `.exe` names. The version stamped in those `.exe` files. The date (only the date) of each aGolden app's own `window.json` / `tray.json`, for the order of the tiles. |
| **Writes** | `C:\Users\<you>\aGolden\aGoldenHub\Settings` (its list, settings, the apps you set to *Run as administrator*, your Claude key if you add one, encrypted, and, **only with usage sorting on**, which apps you opened from here and minutes per day in each aGolden app for 60 days; with it off, nothing about use is kept and what an earlier version kept is deleted). Apps it installs go in `C:\Users\<you>\aGolden\<App>` (or the folder in *Install new apps in*); shortcuts in *Start menu → aGolden* only if you turn that on. |
| **Changes to Windows** | Only if you turn on *Start with Windows*: one entry in your user's startup list. Uninstalling an app removes that app's own startup entry and shortcut. Only if you pick a new, empty folder right on a drive in *Install new apps in*: its permissions are set to your account only (`icacls.exe`). |
| **Programs it starts** | The apps you open. Its own helper `aghelper.exe` (lists running programs, closes an app, and, only with *Run as administrator* on for that app, opens it through Windows' *Run as administrator* prompt). `icacls.exe` (only for a new folder on a drive, as above). |
| **Administrator rights** | aGoldenHub never asks for them itself. *Run as administrator* (off, per app) opens that one app through Windows' own prompt, every time. |

### Linux
| | |
|---|---|
| **Reads** | Only if *Sort my apps by how much I use them* is on: the name of the program in front, every 30 s. The list of running programs (to show which aGolden apps are open). `~/Applications`, Desktop, Downloads and Documents, one folder deep, looking only for the aGolden apps' `.AppImage` names. |
| **Writes** | `~/aGolden/aGoldenHub/Settings` (its list, settings, your Claude key if you add one, encrypted, and, only with usage sorting on, minutes per day in each aGolden app for 60 days). Apps it installs go in `~/Applications`; app-menu entries in `~/.local/share/applications` only if you turn that on. |
| **Changes to your system** | Only if you turn on *Start when I sign in*: one file in `~/.config/autostart`, removed when you turn it off. |
| **Administrator rights** | Never asked for. |

### Android
| | |
|---|---|
| **Reads** | Which aGolden apps are installed. How long each was used, only if you grant *Usage access* in Android's settings. |
| **Writes** | Its own private storage, and the downloaded `.apk` while installing. |
| **Permissions** | Internet; install and uninstall apps (Android asks each time); notifications (asked only when you turn on *Tell me about updates*); run at startup and background jobs (only for notifications or root *Update automatically*); Usage access (only if you grant it). It can only see the 4 aGolden public apps. |
| **Root (optional)** | Only if you allow it in your root manager: installs updates with `pm install` so Android doesn't ask each time. |

## What it sends over the internet

**By itself:** nothing. It only checks when you press *Check for updates* (Windows and Linux) or pull down (Android), or a few times a day if you turn on *Tell me about updates*. Nothing installs by itself, except: right after a check you started, if *Install right away when I press Check for updates* is on; and on Android with root and *Update my apps automatically* on.

- **On Windows,** the built-in spell checker is off, so no spelling dictionary is downloaded when the app opens.

Everything else happens only when you use the feature:

- **Update checks:** `api.github.com`: which release is newest for each aGolden public repo (the `agolden…-public` repos, and `agoldendiagnose-app` on Windows). No account, no token.
- **Install / Update / Update all:** downloads that app's `.exe`, `.AppImage` or `.apk` from its GitHub release, only when you press it (or right after a check you started, if *Install right away* is on). Its SHA-256 is checked against GitHub's before it's used.
- **✨ What's new (optional):** gets the list of changes (commit messages) between your version and the newest from GitHub, and sends it to `api.anthropic.com` with your own Claude API key.

- **The aGoldenHub card and bar** (Settings → aGoldenHub): the card shows one of the other public aGolden apps, with a link to
  [aGoldenHub](https://github.com/SirGoldenTaco/agoldenhub-public); **Show the aGoldenHub bar at the bottom of the app** (off at first) adds a bar that goes through them. Both are
  plain links: nothing is loaded or sent until you click one.

That's the complete list of addresses in the code. There's no account, no ads, no analytics and no log server. A Claude API key, if you add one, stays on your device and goes only to `api.anthropic.com` (each answer costs a few cents on your own Claude Console account).

## Pop-ups and command windows

Every question and message is the app's own pop-up, in its own look. A command window shows only in two cases, and an
in-app pop-up says so first, with what it does: while an update installs (**Update to v…**, **Force update**, or
**Install right away when I press Check for updates**: Windows' own command prompt waits for the app to close, puts the
new version in place of the old .exe, opens the app again and closes itself), and for **Reset the app** / **Uninstall**
in the Danger zone (it finishes the job once the app has closed).

## Checking it yourself

- **The code:** everything the app runs is in this repo (`desktop/` and `ui/` for Windows and Linux, `android/` for Android).
- **Built by GitHub:** every release is made by GitHub Actions from this code ([`.github/workflows/build.yml`](.github/workflows/build.yml)), on GitHub's own machines; nothing is uploaded by hand. Each release names the commit and links to the exact build.
- **Signed attestations:** GitHub signs a record of which build made each file. With the [GitHub CLI](https://cli.github.com):
  ```
  gh attestation verify aGoldenHub.exe -R SirGoldenTaco/agoldenhub-public
  gh attestation verify aGoldenHub.apk -R SirGoldenTaco/agoldenhub-public
  gh attestation verify aGoldenHub.AppImage -R SirGoldenTaco/agoldenhub-public
  ```
- **SHA-256 and VirusTotal:** every release lists each file's SHA-256 and links its VirusTotal scan (about 70 antivirus engines).
- **Antivirus warnings:** a few antivirus engines may flag the Windows `.exe` because it downloads and installs other apps and updates itself. Its build attestation and SHA-256 above show it is exactly the file GitHub built from this code. The false positive has been reported.
- **No log server:** the app has no address to send logs or reports to.
- **The Android signing key** belongs to the aGolden public editions only; its certificate names no person (`CN=aGolden public edition`).
- **Build it yourself:** fork the repo and run the *Build apps* workflow, or on your PC:

  Windows (Node.js 22):
  ```
  cd desktop
  mkdir web & copy ..\ui\index.html web\index.html
  npm install
  npm run dist
  ```
  Linux (Node.js 22):
  ```
  cd desktop
  mkdir -p web && cp ../ui/index.html web/index.html
  npm install
  npm run dist:linux
  ```
  Android (JDK 17, Android SDK, Gradle 8.9):
  ```
  cd android
  gradle :app:assembleRelease
  ```

## Removing it

> ⚠️ **Reset the app** and **Uninstall** can't be undone: they delete where it found your apps, its update log, its settings and your Claude key. Apps it installed stay until you uninstall them.

**From the app:** Settings → **Danger zone** (dark red, folded until you open it). Press a button 3 times, then the app
asks once more and shows exactly what goes and what stays; nothing happens unless you say Yes.

- **Reset the app** empties its `Settings` folder and opens it again.
- **Uninstall** removes its `Settings` and `bin`, its shortcuts and starting with Windows (Linux: at sign-in), then tells you
  where the .exe is (it is deleted too only when it sits inside its own folder; otherwise delete it yourself). The apps it
  installed stay. On Android, Uninstall opens Android's own uninstall screen.

**By hand:**

**Windows:** Close it (also from the tray) and delete `aGoldenHub.exe` wherever you put it, then `C:\Users\<you>\aGolden\aGoldenHub`
and the *Start menu → aGolden* folder if you want its settings and shortcuts gone. Apps it installed stay until you uninstall
them (from the Hub, or by deleting their folder in `C:\Users\<you>\aGolden`, or `%LOCALAPPDATA%\Programs\<App>` for older installs).
**Update all** updates aGoldenHub itself last. Settings has an update log (last 500 lines, **Clear the log**).

**Linux:** Close it (also from the tray) and delete `aGoldenHub.AppImage`, then `~/aGolden/aGoldenHub`. Apps it installed stay in
`~/Applications` until you uninstall them. If you turned on *Start when I sign in*, turn it off first (or delete its file in
`~/.config/autostart`). A key kept in your system keyring stays there until you remove it with your desktop's keyring app.

**Android:** uninstall it like any app (long-press its icon → Uninstall); its data goes with it.

## Notes

- Windows 10 / 11 (64-bit), Linux (64-bit) and Android 10 or newer.
- Usage sorting is off until you turn it on; on Android it also needs *Usage access*.
- A hobby project, provided as is, without warranty.
- Found a bug? [Open an issue](../../issues/new/choose) (keep personal details out of it). A security problem? See [SECURITY.md](.github/SECURITY.md).

## What changed

See [CHANGELOG.md](CHANGELOG.md). Each release also lists the files changed since the one before, with a link to the line-by-line comparison.

## Licence

[MIT](LICENSE).

## About

All the aGolden apps in one place, on Windows, Linux and Android: what's installed, which version, what's new, and one click to install, open, update or uninstall them. No account, no tracking.
