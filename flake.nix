{
  # aGoldenHub, built by Nix (docs/nix.md: what is here so far and the migration plan). So far:
  # - `nix build .#<app>-page` (app-store, golden-timer, golden-noise): that app's page, built with one shared
  #   node_modules from package-lock.json (nix/npm.nix).
  # The Android toolchain, pinned (docs/android-testing.md), as two shells:
  # - `nix develop .#android`: what an APK build needs and nothing else: JDK 17, Gradle 9, Node and the Android SDK
  #   (platform 34, build-tools 36.0.0, platform-tools). nix/android/apk.mjs and CI use it; CI keeps it in the Cachix
  #   cache (packages/desktop/docs/packaging.md#ci).
  # - `nix develop .#android-emulator`: the same plus the emulator and an x86_64 Android 14 system image, for
  #   nix/android/try-app.sh.
  description = "aGoldenHub";
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  outputs =
    { nixpkgs, ... }:
    let
      system = "x86_64-linux";
      pkgs = import nixpkgs {
        inherit system;
        # the SDK's licence must be accepted to download it; the system image is unfree
        config = {
          android_sdk.accept_license = true;
          allowUnfree = true;
        };
      };
      buildTools = "36.0.0";
      sdkWith =
        withEmulator:
        (pkgs.androidenv.composeAndroidPackages {
          platformVersions = [ "34" ];
          buildToolsVersions = [ buildTools ];
          includeEmulator = withEmulator;
          includeSystemImages = withEmulator;
          systemImageTypes = [ "google_apis" ];
          abiVersions = [ "x86_64" ];
        }).androidsdk;
      shellWith =
        withEmulator:
        let
          androidsdk = sdkWith withEmulator;
          sdk = "${androidsdk}/libexec/android-sdk";
        in
        pkgs.mkShell {
          packages = [
            pkgs.jdk17
            pkgs.gradle_9
            androidsdk
            pkgs.nodejs_26
          ];
          ANDROID_HOME = sdk;
          ANDROID_SDK_ROOT = sdk;
          JAVA_HOME = pkgs.jdk17.home;
          # AGP would otherwise fetch its own aapt2 build, which needs a normal Linux loader
          GRADLE_OPTS = "-Dorg.gradle.project.android.aapt2FromMavenOverride=${sdk}/build-tools/${buildTools}/aapt2";
          shellHook = ''
            export PATH="${pkgs.lib.optionalString withEmulator "${sdk}/emulator:"}${sdk}/platform-tools:${sdk}/cmdline-tools/latest/bin:$PATH"
            echo "aGolden Android: JDK 17, $(gradle --version 2>/dev/null | grep -m1 "^Gradle "), SDK in \$ANDROID_HOME"
          '';
        };
      npm = import ./nix/npm.nix {
        inherit pkgs;
        root = ./.;
      };
    in
    {
      # `nix build .#<app>-page`: that app's page (its svelte-app's build/), as the hosts ship it
      packages.${system} = {
        node-modules = npm.nodeModules;
      }
      // pkgs.lib.mapAttrs' (app: drv: pkgs.lib.nameValuePair "${app}-page" drv) npm.pages;
      devShells.${system} = {
        android = shellWith false;
        android-emulator = shellWith true;
      };
    };
}
