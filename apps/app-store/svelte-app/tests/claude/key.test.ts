import { beforeEach, expect, test, vi } from 'vitest';

// the key is read once, when the module loads: each test loads a fresh copy
const load = async () => (await import('#lib/claude/key.js')).claudeKey;

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});

test('no saved key: empty, no message', async () => {
	const key = await load();
	expect(key.value).toBe('');
	expect(key.message).toBe('');
});

test('a saved key is there at start, with "Key saved."', async () => {
	localStorage.setItem('agc.key', 'sk-1');
	const key = await load();
	expect(key.value).toBe('sk-1');
	expect(key.message).toBe('Key saved.');
});

test('save trims and keeps it on the device', async () => {
	const key = await load();
	key.save('  sk-2 \n');
	expect(key.value).toBe('sk-2');
	expect(localStorage.getItem('agc.key')).toBe('sk-2');
	expect(key.message).toBe('Key saved.');
});

test('saving nothing removes the key', async () => {
	localStorage.setItem('agc.key', 'sk-1');
	const key = await load();
	key.save('   ');
	expect(key.value).toBe('');
	expect(key.message).toBe('Key removed.');
	vi.resetModules();
	expect((await load()).value).toBe('');
});
