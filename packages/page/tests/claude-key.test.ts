import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ClaudeKey, type ClaudeKeyStore, localKeyStore } from '../src/claude-key.svelte.js';

const STORAGE_KEY = 'test.claude.key';

beforeEach(() => {
	localStorage.clear();
});

describe('in localStorage (localKeyStore)', () => {
	const load = () => new ClaudeKey(localKeyStore(STORAGE_KEY));

	test('no saved key: empty, no message', () => {
		const key = load();
		expect(key.isLoaded).toBe(true);
		expect(key.value).toBe('');
		expect(key.message).toBe('');
	});

	test('a saved key is there at start, with "Key saved."', () => {
		localStorage.setItem(STORAGE_KEY, 'sk-1');
		const key = load();
		expect(key.value).toBe('sk-1');
		expect(key.message).toBe('Key saved.');
	});

	test('save trims and keeps it on the device', () => {
		const key = load();
		void key.save('  sk-2 \n');
		expect(key.value).toBe('sk-2');
		expect(localStorage.getItem(STORAGE_KEY)).toBe('sk-2');
		expect(key.message).toBe('Key saved.');
	});

	test('the line under the field is also a status the field can put in its own words', () => {
		const key = load();
		const seen = [key.status];
		void key.save('sk-2');
		seen.push(key.status);
		void key.save('');
		seen.push(key.status);
		expect(seen).toEqual(['', 'saved', 'removed']);
	});

	test('saving nothing removes the key', () => {
		localStorage.setItem(STORAGE_KEY, 'sk-1');
		const key = load();
		void key.save('   ');
		expect(key.value).toBe('');
		expect(key.message).toBe('Key removed.');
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
		expect(key.message).toBe('Key saved.');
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
		void key.save('sk-new');
		await vi.waitFor(() => {
			expect(key.isLoaded).toBe(true);
		});
		expect(key.value).toBe('sk-new');
		expect(store.save).toHaveBeenCalledExactlyOnceWith('sk-new');
	});

	test('a save that fails says so', async () => {
		const key = new ClaudeKey({
			load: () => '',
			save: (): Promise<void> => Promise.reject(new Error('disk full'))
		});
		void key.save('sk-1');
		expect(key.message).toBe('Key saved.');
		await vi.waitFor(() => {
			expect(key.message).toBe("The key couldn't be saved.");
		});
		expect(key.status).toBe('saveFailed');
	});
});
