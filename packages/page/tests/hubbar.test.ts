import { beforeEach, expect, test, vi } from 'vitest';

const load = async () => (await import('../src/hubbar.svelte.js')).hubBar;

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});

test('the bar is off until turned on, and the choice is kept under ag-hubbar', async () => {
	const bar = await load();
	expect(bar.shown).toBe(false);
	bar.set(true);
	expect(localStorage.getItem('ag-hubbar')).toBe('1');
	vi.resetModules();
	expect((await load()).shown).toBe(true);
	(await load()).set(false);
	expect(localStorage.getItem('ag-hubbar')).toBe('0');
});
