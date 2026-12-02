#!/usr/bin/env node
// aGoldenHub's version: `node .github/version.mjs` prints it (CI tags the release `v<it>`).
// It fails unless every package.json below has the same version and it is semver MAJOR.MINOR.PATCH.
// Their paths are from the repo root (this file sits in .github/), so it runs from any folder.
import fs from 'node:fs';

const FILES = [
	'apps/app-store/windows/package.json',
	'apps/app-store/linux-appimage/package.json',
	'apps/app-store/android/package.json',
	'packages/desktop/package.json'
];
// semver.org's core version: no leading zeros (pre-release and build suffixes aren't used here)
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

const versions = FILES.map((f) => {
	const pkg = /** @type {{ version?: unknown }} */ (
		JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'))
	);
	return { f, v: String(pkg.version) };
});
const version = versions[0]?.v ?? '';
const wrong = versions.filter(({ v }) => v !== version || !SEMVER.test(v));
if (wrong.length) {
	console.error(`version.mjs: every version must be the same MAJOR.MINOR.PATCH (${version}):`);
	for (const { f, v } of wrong) console.error(`  ${f}: ${v}`);
	process.exit(1);
}
console.log(version);
