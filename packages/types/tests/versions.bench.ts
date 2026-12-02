import { expect, test } from 'vitest';
import { compareVersions, tidyVersion } from '../src/versions.js';

// Benchmarks (`npm run bench`, docs/monorepo.md#benchmarks): version handling runs for every app on each status refresh.
// Local copies skip Vite's module-runner getter on every call, so the numbers measure the function, not the import.
const compare = compareVersions,
	tidy = tidyVersion;

// the shapes GitHub tags and file stamps arrive in
const VERSIONS = [
	'v1.2.0',
	'1.10.3',
	'2.0',
	'v0.9.12',
	'1.2',
	'10.0.0.0',
	'',
	'v3.1.4.1',
	'1.0.0-beta'
];

test('compareVersions: sort a release list', async ({ bench }) => {
	let sorted: string[] = [];
	await bench('sort', () => {
		sorted = [...VERSIONS].sort(compare);
	}).run();
	expect(sorted).toHaveLength(VERSIONS.length);
});

test('tidyVersion: every shape', async ({ bench }) => {
	let out = '';
	await bench('tidy', () => {
		for (const v of VERSIONS) out = tidy(v);
	}).run();
	expect(typeof out).toBe('string');
});
