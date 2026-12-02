# What changed in aGoldenHub

Newest first. Each release on GitHub also lists the files changed since the one before.

## 2.1

- **Fixed: update checks.** aGoldenHub looked for every app's newest version under the wrong GitHub account, so other apps showed no update. It now looks in each app's own repo again, and for itself in `viilima/agoldenhub-public`.

No new internet connections.

## 1.8

- **Fixed (privacy):** with **Sort my apps by how much I use them** off, earlier versions still saved, on this computer only, when you opened an app from aGoldenHub and how many times. Nothing was ever sent anywhere. 1.8 no longer notes anything with the switch off, and deletes what earlier versions noted as soon as it starts (and whenever you turn the switch off). Versions 1.5 to 1.7 are removed from GitHub; please update to 1.8.
- **New: search and views.** A search box (names and descriptions; **Esc** clears it) and four views: **Cards**, **Grid**, **List** and **Tiles** (also in Settings → Display). In **Tiles**, a click opens the app's details as a pop-up.
- **New: Run as administrator** (Windows, off, per app): only on the apps that gain something from it ([aGoldenStorage](https://github.com/SirGoldenTaco/agoldenstorage-public), [aGoldenCapture](https://github.com/SirGoldenTaco/agoldencapture-public), [aGoldenDiagnose](https://github.com/SirGoldenTaco/agoldendiagnose-app)); the others say **Nothing gained from admin!** Turning it on first shows what that app can also do as administrator; only **Turn it on** turns it on. Windows asks every time the app is opened from aGoldenHub.
- **New: feedback when opening an app.** Its tile or button pulses gold and says **Starting…** until it's running, then **aGoldenX is open**; if it doesn't start within 15 seconds, or you press No in Windows' prompt, it says so.
- **Tiles at the top:** running apps first, then the most recently used, then the rest. With usage sorting off, "recently used" only comes from what this computer already shows (each app's own window-position file date, only read) and the apps opened since aGoldenHub started (kept in memory, not saved).
- **Changed: where new apps go (Windows):** `C:\Users\<you>\aGolden\<app>`, with each app's files in `<app>\Files`, so each account on a shared PC has its own. **Settings → Install new apps in** picks another folder. Apps already installed elsewhere stay and are updated there. **Open folder** and **Files** buttons on installed apps. Uninstalling never deletes an app's **Files** folder.
- **First start:** a line says _Press Check for updates to see what you can install_; nothing is asked from GitHub by itself.

No new internet connections.

## 1.7 (removed from GitHub, see 1.8)

- **Fixed:** apps opened from aGoldenHub no longer receive aGoldenHub's own file location. Before, an app opened this way could take aGoldenHub's file for its own: its Danger zone showed aGoldenHub's file, and its Uninstall or self-update could have acted on that file instead of its own. Every app now checks which file is really its own.

## 1.6 (removed from GitHub, see 1.8)

- **New in the list:** [aGoldenEditor](https://github.com/SirGoldenTaco/agoldeneditor-public), [aGoldenConverter](https://github.com/SirGoldenTaco/agoldenconverter-public), [aGoldenGIF](https://github.com/SirGoldenTaco/agoldengif-public), [aGoldenCapture](https://github.com/SirGoldenTaco/agoldencapture-public) and [aGoldenStorage](https://github.com/SirGoldenTaco/agoldenstorage-public) (Windows and Linux).
- **New: update log** (Settings): what happened during an update or **Update all** can be read afterwards, even after aGoldenHub restarted itself. It keeps the last 500 lines; **Clear the log** empties it.
- **Update all** updates aGoldenHub itself last, after every other app.
- **New: Start setup.** The first time you open the app, and once after this update, a short setup goes through every setting, one screen at a time. Nothing changes unless you change it; **Skip the start setup** leaves everything as it is. Settings → Start setup → **Run the start setup again** shows it again.
- **New, off: Ask before quitting.** The X (when it doesn't close to the tray) and **Quit** ask first.
- **New: Settings → Danger zone** (folded until you open it): **Reset the app**, **Uninstall** and **Uninstall and delete its settings**. Each button must be pressed 3 times, then the app asks once more and shows what will be deleted. Uninstall removes the app's own file, its own folder in `%LOCALAPPDATA%\Programs` if it was installed there (in an unzipped copy: only the files on the app's own list, written when it was built, that are still exactly as they were: same name, size and SHA-256), its Start menu shortcuts and starting with Windows. Folders go only if nothing else is left in them. What only works once the app has closed is done by one plain, visible command window; no script file, nothing hidden. Files you saved with the app always stay. On Android, Uninstall opens Android's own uninstall screen (the app asks for permission to show it, nothing more).
- **Fixed:** the X now does only what **Close to the system tray** says (off: the X quits), even with **Tell me about updates** on.
- **No PowerShell anymore.** Windows questions (which apps are installed, closing an app) go to a small helper program built from its source in the same GitHub build.
- **Settings no longer redraws its Updates card all the time** (it used a little processor; nothing visible changed).
- **Fixed:** the top bar is readable in the Light theme.

No new internet connections.

## 1.5 (removed from GitHub, see 1.8)

- **New: [aGoldenFinder](https://github.com/SirGoldenTaco/agoldenfinder-public) and [aGoldenReaction](https://github.com/SirGoldenTaco/agoldenreaction-public) are in the list** (Windows and Linux): install, open, update and uninstall them from aGoldenHub, like the other apps. Not in the Android list (no Android version yet).

## 1.4

- **Fixed:** on Windows, 1.3 closed with an error as it opened.

## 1.3 (taken down: closed with an error on Windows; replaced by 1.4)

- **New: Linux (64-bit).** Download `aGoldenHub.AppImage` from the release, make it runnable and open it; nothing to install, no administrator rights. Built by GitHub on its own Linux machine, with its SHA-256, a build attestation and a VirusTotal scan on the release page, like the Windows and Android files. On Linux it installs the apps into `~/Applications`; _Add apps to the app menu_ and _Start when I sign in_ are optional (off).
- **Every download is checked:** before an app is installed or updated, its SHA-256 must match the one GitHub lists for that release; if it doesn't, nothing is installed.
- **[aGoldenDiagnose](https://github.com/SirGoldenTaco/agoldendiagnose-app) on Windows now installs from its zip** (`aGoldenDiagnose-windows.zip`, the app and its helper side by side) into `%LOCALAPPDATA%\Programs\aGoldenDiagnose`; its settings and reports aren't touched. On Linux it installs its `.AppImage`.
- **New, off: Install right away when I press Check for updates** (Settings → Updates). On: a new version found by a check you start installs at once. Off (the default): the app only says what it found and waits for you to press Update. Update all / Later stays the default.

## 1.2

- **[aGoldenDiagnose](https://github.com/SirGoldenTaco/agoldendiagnose-app) (Windows) is now in the list:** install, open, update and uninstall it from aGoldenHub, like the other apps. It comes from its own public repo, [agoldendiagnose-app](https://github.com/SirGoldenTaco/agoldendiagnose-app).
- **Same rules as every app:** Check for updates only shows what it found; nothing installs until you press Update or Update all; no Start-menu shortcut is made unless that setting is on; "Also delete its settings and saved data" starts unticked.

## 1.1 — first public release

- **First public release:** every aGolden app in one list, with the version you have and the newest one: Install, Open, Update, Uninstall and GitHub links.
- **Everything starts off:** nothing is on until you choose it, and the app doesn't go online until you press something.
- **Updates:** Check for updates (Windows: the button at the top; Android: pull down) shows what it found, with Update all and Later. Nothing downloads until you press Update all or an app's own Update.
- **Optional (off):** update notifications (Tell me about updates), sort apps by how much you use them, a Start-menu shortcut for each app it installs (Windows), start with Windows, tray options.
- **Root on Android (optional, off):** install without asking, and update your apps automatically; the only way updates ever install by themselves.
- **✨ What's new (optional):** what changed in an update in plain words, with your own Claude API key.
- **Clean uninstall:** removes the app, its shortcut and its start-with-Windows entry; "Also delete its settings and saved data" starts unticked.
- **Your look:** Light, Dark and AMOLED themes (follows your device until you pick one), text size.
- **On Windows:** the spell checker is off, so nothing is downloaded when the app opens.
