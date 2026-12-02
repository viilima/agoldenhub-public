# @agoldenhub/android-kit

The Java classes every aGolden Android app shares, as one Gradle Android library module (package `com.agolden.kit`). Each app builds against it instead of keeping its own copy. It is an npm workspace only so turbo knows the apps' `apk` task depends on it; it has no npm scripts (no build, lint, typecheck or tests: Gradle compiles it inside each app's build).

## What is in it

| Class                                                 | What                                                                                                                                                                                              | Used by             |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| [Page](src/main/java/com/agolden/kit/Page.java)       | the MainActivity parts every app has: the queue of code waiting for the page to load, the `window.hubDone` answer line (`done`, `error`), the Back key (`window.agBack`), `agAndroid` bar colours | noise, specs, timer |
| [Danger](src/main/java/com/agolden/kit/Danger.java)   | `AGDanger`: Settings → Danger zone (reset / uninstall), asked once more in the app's own pop-up, with the "also delete my saved files" box                                                        | noise, specs, timer |
| [Updates](src/main/java/com/agolden/kit/Updates.java) | `updateCheck` / `updateInstall`: the newest GitHub release of the app and its APK, installed through Android's `PackageInstaller`                                                                 | noise, specs        |
| [Vault](src/main/java/com/agolden/kit/Vault.java)     | `vaultGet` / `vaultSet`: AES-GCM with a key in the Android Keystore (alias `agvault`), kept in the `agvault` SharedPreferences                                                                    | noise, specs        |
| [Net](src/main/java/com/agolden/kit/Net.java)         | `httpPost`: only `https://api.anthropic.com/`, no redirects                                                                                                                                       | noise, specs        |

aGoldenHub ([apps/app-store/android](../../apps/app-store/android/README.md)) doesn't use the kit yet. Its `Danger.java` is an older copy that behaves differently (Android's own dialog, no saved-files box) and its update code (`Hub.java`, `MainActivity.install`) is its own, so they stay there. Its MainActivity has the same queue, answer line, Back key and bar colours as `Page`, but it uses Android Gradle Plugin 9.5.3, which needs Gradle 9.6, while the pinned toolchain ([docs/android-testing.md](../../docs/android-testing.md)) has Gradle 8.14: it can't be built there to check the change, so it keeps its copy until it can.

## What an app passes in

Nothing is read from the library's own `BuildConfig` (a library has none of the app's values). Per-app values are constructor arguments:

```java
page = new Page(this, web);                                       // web: the app's WebView
web.addJavascriptInterface(page.theme(), "agAndroid");
web.addJavascriptInterface(new Danger(this, web), "AGDanger");    // the app's name comes from its manifest label
updates = new Updates(this, page::js, this::toast,
    "SirGoldenTaco/agoldennoise-public", "aGoldenNoise",           // repository; app name → aGoldenNoise.apk, User-Agent, messages
    BuildConfig.VERSION_NAME, BuildConfig.UPDATE_TOKEN);          // the app's BuildConfig
vault = new Vault(this);
```

Each app keeps its own `HUBA` bridge (which page may call, which threads answer, which calls exist) and answers with `page.js(Page.done(id, ok, out))`.

## Names that must never change

`Vault`'s Keystore alias and SharedPreferences file (`agvault`) and its format (base64 of a 12-byte IV + AES-GCM) are the released apps': renaming them loses every saved key. The library adds no permission: its [manifest](src/main/AndroidManifest.xml) merges nothing, and each app's own manifest declares what the classes it uses need (`INTERNET`, `REQUEST_INSTALL_PACKAGES`, `REQUEST_DELETE_PACKAGES`).

## How an app includes it

```groovy
// apps/<app>/android/settings.gradle
include ':app', ':kit'
project(':kit').projectDir = file('../../../packages/android-kit')

// apps/<app>/android/build.gradle: the library plugin at the app's AGP version
plugins { id 'com.android.application' version '8.5.2' apply false; id 'com.android.library' version '8.5.2' apply false }

// apps/<app>/android/app/build.gradle
dependencies { implementation project(':kit') }
```

and `"@agoldenhub/android-kit": "*"` in the app's android `package.json` `devDependencies`. The kit builds with the including app's Android Gradle Plugin (8.5.2 in every app that uses it), into `apps/<app>/android/build/kit/`. `minSdk` 24 is the lowest of the apps (aGoldenTimer); keep it at or below every app's.

## What belongs here

A class goes here when two or more Android apps would otherwise carry the same code, and everything that differs per app can be passed in. App-specific behaviour (an app's calls, files it saves, its receivers and services) stays in the app. A class that one app has changed in behaviour stays in that app until the apps agree. No third-party dependency and no AndroidX: the apps don't use them. Don't change a moved class's behaviour here without checking every app that uses it, and build each one (the pinned toolchain: [docs/android-testing.md](../../docs/android-testing.md)):

```sh
nix develop ./nix/android --option extra-platforms i686-linux -c bash -c \
  'npx turbo run build --filter=@agoldenhub/golden-noise-svelte-app && cd apps/golden-noise/android && gradle :app:assembleDebug --no-daemon'
```
