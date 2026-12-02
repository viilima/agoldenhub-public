import { beforeEach, expect, test, vi } from 'vitest';

const load = async () => await import('../src/updates.svelte.js');

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});

test('installNow is off until switched on, and is kept', async () => {
	const { updates } = await load();
	expect(updates.installNow).toBe(false);
	updates.setInstallNow(true);
	expect(updates.installNow).toBe(true);
	expect(localStorage.getItem('ag-upd-now')).toBe('1');
	vi.resetModules();
	expect((await load()).updates.installNow).toBe(true);
	(await load()).updates.setInstallNow(false);
	expect(localStorage.getItem('ag-upd-now')).toBe('0');
});

test('checkOnOpen is off until switched on, and is kept (the released apps’ key)', async () => {
	const { updates } = await load();
	expect(updates.checkOnOpen).toBe(false);
	updates.setCheckOnOpen(true);
	expect(localStorage.getItem('ag-autocheck')).toBe('1');
	vi.resetModules();
	expect((await load()).updates.checkOnOpen).toBe(true);
});
