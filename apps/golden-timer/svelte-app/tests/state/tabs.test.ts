import { beforeEach, expect, test, vi } from 'vitest';
import { parseTab } from '#lib/state/tabs.svelte.js';

const load = async () => (await import('#lib/state/tabs.svelte.js')).tabs;

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});

test('parseTab: a known tab as the earlier app saved it, else the coin page', () => {
	expect(parseTab('timers')).toBe('timers');
	expect(parseTab('set')).toBe('set');
	expect(parseTab('alarms')).toBe('flip');
	expect(parseTab(null)).toBe('flip');
	expect(parseTab(3)).toBe('flip');
});

test('opens where the earlier app was left (ff.tab, JSON)', async () => {
	localStorage.setItem('ff.tab', '"timers"');
	expect((await load()).current).toBe('timers');
});

test('a broken saved value opens the coin page', async () => {
	localStorage.setItem('ff.tab', 'timers');
	expect((await load()).current).toBe('flip');
});

test('show switches and saves the tab the way the earlier app did', async () => {
	const tabs = await load();
	tabs.show('set');
	expect(tabs.current).toBe('set');
	expect(localStorage.getItem('ff.tab')).toBe('"set"');
});
