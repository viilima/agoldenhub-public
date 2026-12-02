import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ClaudeKey, type ClaudeKeyStore, localKeyStore } from '../src/claude-key.svelte.js';

const STORAGE_KEY = 'test.claude.key';

beforeEach(() => {
	localStorage.clear();
});

describe('in localStorage (localKeyStore)', () => {
	const load = () => new ClaudeKey(localKeyStore(STORAGE_KEY));

	test('no saved key: empty, nothing to say', () => {
		const key = load();
		expect(key.isLoaded).toBe(true);
		expect(key.value).toBe('');
		expect(key.status).toBe('');
	});

	test('a saved key is there at start, with "Key saved."', () => {
		localStorage.setItem(STORAGE_KEY, 'sk-1');
		const key = load();
		expect(key.value).toBe('sk-1');
		expect(key.status).toBe('saved');
	});

	test('save trims and keeps it on the device', async () => {
		const key = load();
		await key.save('  sk-2 \n');
		expect(key.value).toBe('sk-2');
		expect(localStorage.getItem(STORAGE_KEY)).toBe('sk-2');
		expect(key.status).toBe('saved');
	});

	test('the line under the field is also a status the field can put in its own words', async () => {
		const key = load();
		const seen = [key.status];
		await key.save('sk-2');
		seen.push(key.status);
		await key.save('');
		seen.push(key.status);
		expect(seen).toEqual(['', 'saved', 'removed']);
	});

	test('saving nothing removes the key', async () => {
		localStorage.setItem(STORAGE_KEY, 'sk-1');
		const key = load();
		await key.save('   ');
		expect(key.value).toBe('');
		expect(key.status).toBe('removed');
		expect(load().value).toBe('');
	});
});

describe('a store that has to ask first (the host)', () => {
	function hostStore(answer: Promise<string>) {
		const store = { load: () => answer, save: vi.fn<ClaudeKeyStore['save']>() };
		return store;
	}

	test('not loaded until it answers, then the key is there', async () => {
		const key = new ClaudeKey(hostStore(Promise.resolve('sk-host')));
		expect(key.isLoaded).toBe(false);
		expect(key.value).toBe('');
		await vi.waitFor(() => {
			expect(key.isLoaded).toBe(true);
		});
		expect(key.value).toBe('sk-host');
		expect(key.status).toBe('saved');
	});

	test('a store that can’t answer: loaded, with no key', async () => {
		const key = new ClaudeKey(hostStore(Promise.reject(new Error('locked'))));
		await vi.waitFor(() => {
			expect(key.isLoaded).toBe(true);
		});
		expect(key.value).toBe('');
	});

	test('a key typed before the store answers wins', async () => {
		const store = hostStore(Promise.resolve('sk-old'));
		const key = new ClaudeKey(store);
		await key.save('sk-new');
		await vi.waitFor(() => {
			expect(key.isLoaded).toBe(true);
		});
		expect(key.value).toBe('sk-new');
		expect(store.save).toHaveBeenCalledExactlyOnceWith('sk-new');
	});

	test('a save that fails says so', async () => {
		const failing: ClaudeKeyStore = {
			load: () => '',
			save: () => Promise.reject(new Error('disk full'))
		};
		const key = new ClaudeKey(failing);
		void key.save('sk-1'); // not awaited: the line says "saved" until the store answers
		expect(key.status).toBe('saved');
		await vi.waitFor(() => {
			expect(key.status).toBe('saveFailed');
		});
		expect(key.status).toBe('saveFailed');
	});
});
