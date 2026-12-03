{
  # Everything needed to build the aGolden Android apps and try them in an emulator, pinned:
  # JDK 17, Gradle 8, the Android SDK (platform 34, build-tools 34.0.0, platform-tools), the emulator and an
  # x86_64 Android 14 system image. Use: `nix develop ./nix/android` from the repo root (docs/android-testing.md).
  description = "aGolden Android toolchain and emulator";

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
      android = pkgs.androidenv.composeAndroidPackages {
        platformVersions = [ "34" ];
        buildToolsVersions = [ "34.0.0" ];
        includeEmulator = true;
        includeSystemImages = true;
        systemImageTypes = [ "google_apis" ];
        abiVersions = [ "x86_64" ];
      };
      sdk = "${android.androidsdk}/libexec/android-sdk";
      # `try-app`: a menu to pick an app, then build it, run it on a device and check it (try-app.sh)
      try-app = pkgs.writeShellApplication {
        name = "try-app";
        runtimeInputs = [
          pkgs.gum
          pkgs.git
        ];
        text = builtins.readFile ./try-app.sh;
      };
    in
    {
      devShells.${system}.default = pkgs.mkShell {
        packages = [
          pkgs.jdk17
          pkgs.gradle_8
          android.androidsdk
          pkgs.nodejs_26
          try-app
        ];
        ANDROID_HOME = sdk;
        ANDROID_SDK_ROOT = sdk;
        JAVA_HOME = pkgs.jdk17.home;
        # AGP would otherwise fetch its own aapt2 build, which needs a normal Linux loader
        GRADLE_OPTS = "-Dorg.gradle.project.android.aapt2FromMavenOverride=${sdk}/build-tools/34.0.0/aapt2";
        shellHook = ''
          export PATH="${sdk}/emulator:${sdk}/platform-tools:${sdk}/cmdline-tools/latest/bin:$PATH"
          echo "aGolden Android: JDK 17, $(gradle --version 2>/dev/null | grep -m1 "^Gradle "), SDK in \$ANDROID_HOME. Try an app: try-app"
        '';
      };
    };
}
