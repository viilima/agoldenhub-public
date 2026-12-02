import { afterEach, expect, test, vi } from 'vitest';
import { idbSoundStore } from '#lib/components/timesup/soundStore.js';

afterEach(() => {
	vi.unstubAllGlobals();
});

test('without IndexedDB the list reads as nothing and saving does nothing', async () => {
	vi.stubGlobal('indexedDB', undefined);
	await expect(idbSoundStore.load()).resolves.toBeNull();
	await expect(idbSoundStore.save([])).resolves.toBeUndefined();
});

test('a database that fails to open reads as nothing', async () => {
	vi.stubGlobal('indexedDB', {
		open: () => {
			const request: { onerror?: () => void } = {};
			queueMicrotask(() => request.onerror?.());
			return request;
		}
	});
	await expect(idbSoundStore.load()).resolves.toBeNull();
});

test('reads and writes the list under "list" in store "s" of "ff-asounds"', async () => {
	const stored = new Map<string, unknown>();
	const opened: string[] = [];
	const later = (fn: () => void): void => {
		queueMicrotask(fn);
	};
	const db = {
		transaction: () => {
			const transaction: { oncomplete?: () => void; objectStore: () => unknown } = {
				objectStore: () => ({
					get: (key: string) => {
						const request: { result?: unknown; onsuccess?: () => void } = {};
						later(() => {
							request.result = stored.get(key);
							request.onsuccess?.();
						});
						return request;
					},
					put: (value: unknown, key: string) => {
						stored.set(key, value);
						later(() => transaction.oncomplete?.());
					}
				})
			};
			return transaction;
		}
	};
	vi.stubGlobal('indexedDB', {
		open: (name: string) => {
			opened.push(name);
			const request: { result?: unknown; onsuccess?: () => void } = {};
			later(() => {
				request.result = db;
				request.onsuccess?.();
			});
			return request;
		}
	});
	await idbSoundStore.save([{ id: 'a' }]);
	expect(stored.get('list')).toEqual([{ id: 'a' }]);
	await expect(idbSoundStore.load()).resolves.toEqual([{ id: 'a' }]);
	expect(opened).toEqual(['ff-asounds', 'ff-asounds']);
});
