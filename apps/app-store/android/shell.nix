# The Android build tools at the versions this app needs: JDK 17, Gradle 8 (AGP 8.5 doesn't run on Gradle 9),
# SDK platform 34 and build-tools 34.0.0. Use: NIXPKGS_ALLOW_UNFREE=1 nix-shell apps/app-store/android/shell.nix
{
  pkgs ? import <nixpkgs> {
    config.allowUnfree = true;
    config.android_sdk.accept_license = true;
  },
}:
let
  sdk =
    (pkgs.androidenv.composeAndroidPackages {
      platformVersions = [ "34" ];
      buildToolsVersions = [ "34.0.0" ];
      includeEmulator = false;
      includeNDK = false;
    }).androidsdk;
in
pkgs.mkShell {
  packages = [
    pkgs.jdk17
    pkgs.gradle_8
    pkgs.nodejs
    sdk
  ];
  JAVA_HOME = pkgs.jdk17.home;
  ANDROID_HOME = "${sdk}/libexec/android-sdk";
  # aapt2 from Maven is a dynamic binary that NixOS can't run; use the SDK's own
  GRADLE_OPTS = "-Dorg.gradle.project.android.aapt2FromMavenOverride=${sdk}/libexec/android-sdk/build-tools/34.0.0/aapt2";
}
