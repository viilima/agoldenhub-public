import { beforeEach, expect, test, vi } from 'vitest';

beforeEach(() => {
	vi.resetModules();
});

const fresh = async () => (await import('#lib/components/report/report.svelte.js')).report;

test('the saved level is read once; a new install shows Detailed', async () => {
	const r = await fresh();
	r.load();
	expect(r.level).toBe(2);
	localStorage.setItem('agoldenspecs:level', '0');
	r.load();
	expect(r.level).toBe(0);
});

test('choosing a level saves it under the released key', async () => {
	const r = await fresh();
	r.setLevel(3);
	expect(localStorage.getItem('agoldenspecs:level')).toBe('3');
});

test('scanning is true while reading or reading again', async () => {
	const r = await fresh();
	expect(r.scanning).toBe(false);
	r.status = { kind: 'again' };
	expect(r.scanning).toBe(true);
	r.status = { kind: 'failed', why: 'x' };
	expect(r.scanning).toBe(false);
});
