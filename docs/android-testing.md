# Trying the Android apps

[nix/android/flake.nix](../nix/android/flake.nix) pins what the Android apps need: JDK 17, Gradle 8, the Android SDK (platform 34, build-tools 34.0.0, platform-tools), the emulator and an x86_64 Android 14 image. Its dev shell also has `try-app` ([nix/android/try-app.sh](../nix/android/try-app.sh)): a menu of the apps (every `apps/<app>/android`); the one you pick gets its page and a debug APK built, starts on a device and is checked that it keeps running.

```sh
# from the repo root; the first run downloads a few GB into the Nix store
nix develop ./nix/android --option extra-platforms i686-linux   # the shell; then, anywhere in the repo:
try-app                # menu: pick an app with the arrow keys and Enter, or "stop the emulator"; Esc quits
try-app golden-timer   # that app, no menu (scripts and agents: the menu needs a terminal)
try-app --stop         # shut the emulator down
```

- The shell holds a copy of `try-app.sh` made when it started: after editing the script, leave it and run `nix develop` again.
- `--option extra-platforms i686-linux`: nixpkgs' build-tools need one 32-bit library (`ncurses5`). Leave it out once `extra-platforms = i686-linux` is in `/etc/nix/nix.conf`.
- The app: its folder name under `apps/` (`golden-timer`) or the folder itself (`apps/golden-timer/`). Before building it runs `npm install` when `node_modules` is older than `package-lock.json` or lacks the app's link, as after a pull or merge that adds a workspace (else the page build fails with `failed to resolve import "@agoldenhub/…"`).
- The device: `ANDROID_SERIAL` if set, else the one device `adb` sees (a phone with USB debugging works too), else the `agolden-34` emulator, created once in `~/.android/avd` and started headless on port 5554 (`emulator-5554`; `TRY_PORT=5584` picks another when something on the machine holds 5554 or 5555, which adb needs; 2 GB, software GPU; KVM needed). It keeps running between tries.
- The APK is the debug build (`assembleDebug`, the SDK's debug key), so no release keystore is needed. It installs over an earlier debug copy, not over a release one signed with the real key: uninstall that first.
- What it leaves in `apps/<app>/android/app/build/try/`: `screen.png`, `logcat.txt` (the app's process and any crash), `console.txt` (the page's console messages from the WebView), `emulator.log`. It exits 1 when the APK doesn't build, install or keep running.

The page's own behaviour is tested by its Vitest tests; this checks that the Android shell builds, installs and shows the page on a real Android.
