import { beforeEach, expect, test, vi } from 'vitest';

const load = async () => await import('#lib/state/app.svelte.js');

beforeEach(() => {
	localStorage.clear();
	document.documentElement.lang = '';
	vi.resetModules();
});

test('isFrench follows the page’s language', async () => {
	expect((await load()).isFrench).toBe(false);
	vi.resetModules();
	document.documentElement.lang = 'fr-CA';
	expect((await load()).isFrench).toBe(true);
	vi.resetModules();
	document.documentElement.lang = 'FR';
	expect((await load()).isFrench).toBe(true);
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
