import { beforeEach, expect, test, vi } from 'vitest';

const load = async () => (await import('#lib/state/logPrefs.svelte.js')).logPrefs;

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});

test('both switches are off unless saved true', async () => {
	localStorage.setItem('ff.notes', '"yes"');
	const prefs = await load();
	expect(prefs.notes).toBe(false);
	expect(prefs.groupDay).toBe(false);
});

test('switching saves JSON booleans in the earlier keys', async () => {
	const prefs = await load();
	prefs.setNotes(true);
	prefs.setGroupDay(true);
	expect(localStorage.getItem('ff.notes')).toBe('true');
	expect(localStorage.getItem('ff.groupDay')).toBe('true');
});
