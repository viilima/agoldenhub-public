#!/usr/bin/env node
// Builds an aGolden Android app's APK: `node nix/android/apk.mjs [android folder]` (its package.json's `apk` script).
// - The toolchain: JDK 17, Gradle 9 and the Android SDK. When they are already here (ANDROID_HOME and a Java 17), Gradle
//   runs as is; otherwise it runs inside the pinned toolchain, `nix develop .#android` (the repo's flake.nix) (docs/android-testing.md).
//   AGOLDEN_APK_TOOLCHAIN=nix always uses the pinned one (CI does), =here never does.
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

/** why this machine can't build as it is (no Android SDK, or no Java 17 for the Android Gradle plugin); '' if it can */
function notHere() {
	const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
	if (!sdk) return 'ANDROID_HOME is not set';
	if (!fs.existsSync(sdk)) return `ANDROID_HOME (${sdk}) does not exist`;
	const java = spawnSync('java', ['-version'], { encoding: 'utf8' });
	if (java.error) return `no java on PATH (${java.error.message})`;
	return /version "17[."]/.test(`${java.stderr}${java.stdout}`)
		? ''
		: 'java on PATH is not Java 17';
}

const choice = process.env.AGOLDEN_APK_TOOLCHAIN;
if (choice && choice !== 'nix' && choice !== 'here') {
	console.error(`apk: AGOLDEN_APK_TOOLCHAIN is "${choice}": use nix, here or leave it unset`);
	process.exit(2);
}
const why = choice === 'nix' ? 'AGOLDEN_APK_TOOLCHAIN=nix' : choice === 'here' ? '' : notHere();
if (why) console.log(`apk: building in the pinned toolchain, .#android (${why})`);

const gradle = ['gradle', task, '--no-daemon'];
const run = !why
	? spawnSync(gradle[0], gradle.slice(1), { cwd: android, stdio: 'inherit' })
	: spawnSync(
			'nix',
			[
				'develop',
				// the repo as a git flake: tracked files only (a path: ref would copy node_modules and .worktrees into the
				// store), so flake.nix changes need `git add` before they count
				`${root}#android`,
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
