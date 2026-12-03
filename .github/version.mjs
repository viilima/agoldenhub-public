#!/usr/bin/env node
// aGoldenHub's version: `node .github/version.mjs` prints it (CI tags the release `v<it>`).
// It fails unless every package.json below has the same version and it is semver MAJOR.MINOR.PATCH.
// Their paths are from the repo root (this file sits in .github/), so it runs from any folder.
// .github/release.mjs imports it to check and set the version of a release branch.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

export const FILES = [
	'apps/app-store/windows/package.json',
	'apps/app-store/linux-appimage/package.json',
	'apps/app-store/android/package.json',
	'packages/desktop/package.json'
];
// semver.org's core version: no leading zeros (pre-release and build suffixes aren't used here)
export const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

/** @param {string} file a path from the repo root */
export const fromRoot = (file) => new URL(`../${file}`, import.meta.url);

/** each file's version, as written */
export function readVersions() {
	return FILES.map((f) => {
		const pkg = /** @type {{ version?: unknown }} */ (
			JSON.parse(fs.readFileSync(fromRoot(f), 'utf8'))
		);
		return { f, v: String(pkg.version) };
	});
}

/**
 * The one version, or the files that disagree with it (or aren't MAJOR.MINOR.PATCH).
 * @returns {{ version: string, wrong: { f: string, v: string }[] }}
 */
export function checkVersion() {
	const versions = readVersions();
	const version = versions[0]?.v ?? '';
	return { version, wrong: versions.filter(({ v }) => v !== version || !SEMVER.test(v)) };
}

/**
 * Writes `version` into every file (the rest of each file is kept as it is).
 * @param {string} version
 */
export function setVersion(version) {
	if (!SEMVER.test(version)) throw new Error(`not a MAJOR.MINOR.PATCH version: ${version}`);
	for (const f of FILES) {
		const text = fs.readFileSync(fromRoot(f), 'utf8');
		const next = text.replace(/("version":\s*")[^"]*(")/, `$1${version}$2`);
		if (next === text && !text.includes(`"version": "${version}"`))
			throw new Error(`${f}: no "version" field to set`);
		fs.writeFileSync(fromRoot(f), next);
	}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const { version, wrong } = checkVersion();
	if (wrong.length) {
		console.error(`version.mjs: every version must be the same MAJOR.MINOR.PATCH (${version}):`);
		for (const { f, v } of wrong) console.error(`  ${f}: ${v}`);
		process.exit(1);
	}
	console.log(version);
}
