import { expect, test } from 'vitest';
import { needsUpdate } from '../../src/core/updatable.js';

// Benchmark (`npm run bench`, docs/monorepo.md#benchmarks): status() asks needsUpdate() for every app in the catalog.
// A local copy skips Vite's module-runner getter on every call, so the number measures the function, not the import.
const check = needsUpdate;

// a catalog-sized list: installed, missing, self-updating, current and outdated apps
const APPS = Array.from({ length: 30 }, (_, i) => ({
	here: i % 7 !== 0,
	installed: i % 5 !== 0,
	selfUpdates: i % 11 === 0,
	latest: `v1.${i % 4}.${i}`,
	version: `1.${i % 3}.${i}`
}));

test('needsUpdate: whole catalog', async ({ bench }) => {
	let count = 0;
	await bench('catalog', () => {
		count = APPS.filter(check).length;
	}).run();
	expect(count).toBeGreaterThan(0);
});
