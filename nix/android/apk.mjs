#!/usr/bin/env node
// Builds an aGolden Android app's APK: `node nix/android/apk.mjs [android folder]` (its package.json's `apk` script).
// - The toolchain: JDK 17, Gradle 9 and the Android SDK. When they are already here (ANDROID_HOME and a Java 17), Gradle
//   runs as is; otherwise it runs inside the pinned toolchain, `nix develop ./nix/android` (docs/android-testing.md).
// - Signing: with the release key (KS_PATH or <app>/release.jks, and KS_PASS) a release APK; without it a debug APK,
//   signed with the SDK's debug key, and a warning: it installs on a test phone, but not over a copy from GitHub.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');
const android = path.resolve(process.argv[2] ?? process.cwd());
const keystore = process.env.KS_PATH || path.join(android, 'app', 'release.jks');
const signed = fs.existsSync(keystore) && !!process.env.KS_PASS;
const task = signed ? ':app:assembleRelease' : ':app:assembleDebug';

if (!signed) {
	console.warn(
		'apk: no release key (set KS_PATH and KS_PASS; KS_ALIAS unless it is agoldenpublic): building a DEBUG apk instead.\n' +
			"     It is signed with the SDK's debug key: it installs on a test phone, not over a copy from GitHub."
	);
}

/** is this machine already set up: an Android SDK, and Java 17 for the Android Gradle plugin? */
function toolchainHere() {
	const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
	if (!sdk || !fs.existsSync(sdk)) return false;
	const java = spawnSync('java', ['-version'], { encoding: 'utf8' });
	return /version "17[."]/.test(`${java.stderr}${java.stdout}`);
}

const gradle = ['gradle', task, '--no-daemon'];
const run = toolchainHere()
	? spawnSync(gradle[0], gradle.slice(1), { cwd: android, stdio: 'inherit' })
	: spawnSync(
			'nix',
			[
				'develop',
				// path: reads the folder as it is (a git flake ref would ignore files not yet committed)
				`path:${path.join(root, 'nix', 'android')}`,
				// nixpkgs' build-tools need one 32-bit library (ncurses5)
				'--option',
				'extra-platforms',
				'i686-linux',
				'-c',
				...gradle
			],
			{ cwd: android, stdio: 'inherit' }
		);

if (run.error) {
	console.error(
		`apk: couldn't start ${run.error.message.includes('nix') ? 'nix (install Nix, or set up JDK 17 and the Android SDK)' : 'gradle'}: ${run.error.message}`
	);
	process.exit(1);
}
if (run.status === 0) {
	const kind = signed ? 'release' : 'debug';
	console.log(
		`apk: ${path.relative(root, path.join(android, 'app', 'build', 'outputs', 'apk', kind))}/`
	);
}
process.exit(run.status ?? 1);
