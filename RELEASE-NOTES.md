## What changed

- **Changed: everything the app keeps is in one folder,** `C:\Users\<you>\aGolden\aGoldenHub` (Linux `~/aGolden/aGoldenHub`): `Settings`, `Files` and, if it needs one, its helper program in `bin` (checked against its SHA-256 before every start). Your settings are moved there once from `%APPDATA%\aGoldenHub` (Linux `~/.config/aGoldenHub`); the old folder is removed only after the copy is checked.
- **Changed:** the .exe and the AppImage run from any folder, and you can move them any time; the app never moves itself.
- **Changed: your Claude API key is kept encrypted** (Windows: DPAPI; Linux: the system keyring, or only while the app runs if there's none; Android: the Android Keystore). One kept in plain text by an earlier version is encrypted the first time it's read.
- **Changed: Danger zone.** **Uninstall** now also removes the app's settings, and **keeps your saved files** unless you tick **Also delete my saved files (N files, X MB)** (unticked). **Reset the app** empties only its settings. A folder you picked yourself always stays.
- **Changed:** every pop-up is the app's own, in its look. A command window (while an update installs, or for Reset / Uninstall) is announced first by a pop-up saying what it does.
- **Changed: Settings** is one panel with a card per group; each group's title folds it (remembered on this device).
- **Fixed:** opening the app right after closing it no longer says it's already open: it waits a few seconds and opens.
- **New: Install asks where** the app goes: by default `C:\Users\<you>\aGolden\<app>`, or **Choose another folder…**, with an unticked box *Put a shortcut on my desktop* (your last choice is remembered).
- **New: Move to its own folder** for an app whose .exe sits somewhere else, and for aGoldenHub itself: only when you press it and say yes in a pop-up that shows **From** and **To**; its shortcuts and "start with Windows" follow.
- **Changed:** installing or updating another app starts no command window: aGoldenHub copies the new .exe itself. Only updating aGoldenHub itself shows one, announced first.
- **Changed:** [aGoldenDiagnose](https://github.com/SirGoldenTaco/agoldendiagnose-app) is one .exe like the others (no zip).
- **Changed:** opening an app says **aGoldenX is opening!** (already running: brought to the front, **aGoldenX is open**); [aGoldenTimer](https://github.com/SirGoldenTaco/agoldentimer-public) now comes to the front on a second launch too.
- **Changed:** in the List view every card's buttons are laid out the same; Settings starts with a titled General card, with Updates and the Danger zone last.
- **Fixed:** an uninstalled app no longer shows the Admin mark: uninstalling clears *Run as administrator*, and a new install starts without it.
- **Fixed:** saving or removing your Claude key shows or hides the **What's new** buttons at once.
- **Changed:** uninstalling an app from aGoldenHub removes it with its settings (and its helper programs, shortcuts and "start with Windows" entry), and keeps its saved files unless you tick **Also delete my saved files (N files, X MB)** (unticked; shown only when there are saved files). A folder you picked always stays.

No new internet connections, and every setting stays off.
