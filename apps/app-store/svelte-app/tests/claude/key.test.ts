import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// the key is read once, when the module loads: each test loads a fresh copy
const load = async () => (await import('#lib/claude/key.svelte.js')).claudeKey;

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
	void key.save('  sk-2 \n');
	expect(key.value).toBe('sk-2');
	expect(localStorage.getItem('agc.key')).toBe('sk-2');
	expect(key.message).toBe('Key saved.');
});

test('saving nothing removes the key', async () => {
	localStorage.setItem('agc.key', 'sk-1');
	const key = await load();
	void key.save('   ');
	expect(key.value).toBe('');
	expect(key.message).toBe('Key removed.');
	vi.resetModules();
	expect((await load()).value).toBe('');
});

describe('under the desktop app (it keeps the key)', () => {
	const hostCall = vi.fn<(name: string, args: Record<string, unknown>) => Promise<unknown>>();
	beforeEach(() => {
		hostCall.mockReset();
		window.HUBW = { call: hostCall };
	});
	afterEach(() => {
		delete window.HUBW;
	});

	test('the page never holds the key: save hands it over, and only "is there one" comes back', async () => {
		hostCall.mockResolvedValueOnce({ has: true });
		const key = await load();
		await key.save('  sk-ant-secret ');
		expect(hostCall).toHaveBeenCalledWith('claudeKey', { key: 'sk-ant-secret' });
		expect(key.value).toBe('');
		expect(key.has).toBe(true);
		expect(key.message).toBe('Key saved, encrypted by this computer.');
		expect(localStorage.getItem('agc.key')).toBeNull();
	});

	test('load asks whether there is a key', async () => {
		hostCall.mockResolvedValueOnce({ has: true });
		const key = await load();
		await key.load();
		expect(hostCall).toHaveBeenCalledWith('claudeKey', {});
		expect(key.has).toBe(true);
	});

	test('an earlier version’s key moves into the app, then leaves localStorage', async () => {
		localStorage.setItem('agc.key', 'sk-old');
		hostCall.mockResolvedValueOnce({ has: true });
		const key = await load();
		expect(key.value).toBe('');
		await key.load();
		expect(hostCall).toHaveBeenCalledWith('claudeKey', { key: 'sk-old' });
		expect(localStorage.getItem('agc.key')).toBeNull();
		expect(key.has).toBe(true);
	});

	test('the app can’t keep it (no keyring): the earlier key stays where it was, and the reason shows', async () => {
		localStorage.setItem('agc.key', 'sk-old');
		hostCall.mockResolvedValueOnce({
			error: 'This system has no keyring to protect the key with.'
		});
		const key = await load();
		await key.load();
		expect(localStorage.getItem('agc.key')).toBe('sk-old');
		expect(key.has).toBe(false);
		expect(key.message).toMatch(/no keyring/);
	});

	test('a save the app keeps also drops an earlier version’s localStorage copy', async () => {
		localStorage.setItem('agc.key', 'sk-old');
		hostCall.mockResolvedValueOnce({ has: true });
		const key = await load();
		await key.save('sk-new');
		expect(localStorage.getItem('agc.key')).toBeNull();
	});

	test('removing: the app deletes it', async () => {
		hostCall.mockResolvedValueOnce({ has: false });
		const key = await load();
		await key.save('');
		expect(hostCall).toHaveBeenCalledWith('claudeKey', { key: '' });
		expect(key.has).toBe(false);
		expect(key.message).toBe('Key removed.');
	});
});
