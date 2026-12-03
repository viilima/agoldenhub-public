# Trying the Android apps

[nix/android/flake.nix](../nix/android/flake.nix) pins what the Android apps need, as two shells. `nix/android#build` is what an APK build needs: JDK 17, Gradle 9 (the Android Gradle plugin 9 needs 9.6 or newer), Node and the Android SDK (platform 34, build-tools 36.0.0, platform-tools); `npm run apk` and CI use it, and CI keeps it in a Cachix cache ([packaging.md → CI](../packages/desktop/docs/packaging.md#ci)). The default shell, `nix/android`, adds the emulator and an x86_64 Android 14 image for trying apps. [nix/android/try-app.sh](../nix/android/try-app.sh) builds an app's page and a debug APK, starts it on a device and checks that it keeps running.

```sh
# from the repo root; the first run downloads a few GB into the Nix store
nix develop ./nix/android --option extra-platforms i686-linux -c nix/android/try-app.sh golden-timer   # or app-store
nix develop ./nix/android --option extra-platforms i686-linux -c nix/android/try-app.sh --stop         # shut the emulator down
```

- `--option extra-platforms i686-linux`: nixpkgs' build-tools need one 32-bit library (`ncurses5`). Leave it out once `extra-platforms = i686-linux` is in `/etc/nix/nix.conf`.
- The device: `ANDROID_SERIAL` if set, else the one device `adb` sees (a phone with USB debugging works too), else the `agolden-34` emulator, created once in `~/.android/avd` and started headless on port 5554 (`emulator-5554`; `TRY_PORT=5584` picks another when something on the machine holds 5554 or 5555, which adb needs; 2 GB, software GPU; KVM needed). It keeps running between tries.
- The APK is the debug build (`assembleDebug`, the SDK's debug key), so no release keystore is needed. It installs over an earlier debug copy, not over a release one signed with the real key: uninstall that first.
- What it leaves in `apps/<app>/android/app/build/try/`: `screen.png`, `logcat.txt` (the app's process and any crash), `console.txt` (the page's console messages from the WebView), `emulator.log`. It exits 1 when the APK doesn't build, install or keep running.

The page's own behaviour is tested by its Vitest tests; this checks that the Android shell builds, installs and shows the page on a real Android.
