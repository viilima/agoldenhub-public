import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { read, readJson, remove, write, writeJson } from '../src/storage.js';

beforeEach(() => {
	localStorage.clear();
});
afterEach(() => {
	vi.restoreAllMocks();
});

describe('with working storage', () => {
	test('write then read', () => {
		write('k', 'v');
		expect(read('k')).toBe('v');
		expect(localStorage.getItem('k')).toBe('v');
	});

	test('numbers are kept as text', () => {
		write('n', 1.25);
		expect(read('n')).toBe('1.25');
	});

	test('a missing key gives the fallback (null by default); an empty value is kept', () => {
		expect(read('missing')).toBeNull();
		expect(read('missing', 'dflt')).toBe('dflt');
		write('empty', '');
		expect(read('empty', 'dflt')).toBe('');
	});

	test('remove', () => {
		write('k', 'v');
		remove('k');
		expect(read('k')).toBeNull();
	});

	test('JSON round trip', () => {
		writeJson('j', { apps: [1, 'two'], ok: true });
		expect(readJson('j')).toEqual({ apps: [1, 'two'], ok: true });
	});

	test('readJson: null when missing, empty or not JSON', () => {
		expect(readJson('missing')).toBeNull();
		write('empty', '');
		expect(readJson('empty')).toBeNull();
		write('bad', '{not json');
		expect(readJson('bad')).toBeNull();
	});

	test('writeJson of something JSON cannot hold changes nothing and does not throw', () => {
		write('j', '"before"');
		const loop: Record<string, unknown> = {};
		loop.self = loop;
		expect(() => {
			writeJson('j', loop);
		}).not.toThrow();
		expect(readJson('j')).toBe('before');
	});
});

describe('with storage that throws (blocked or full)', () => {
	test('read gives the fallback', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('SecurityError');
		});
		expect(read('k', 'fb')).toBe('fb');
		expect(read('k')).toBeNull();
		expect(readJson('k')).toBeNull();
	});

	test('write, writeJson and remove are ignored', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('QuotaExceededError');
		});
		vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
			throw new Error('SecurityError');
		});
		expect(() => {
			write('k', 'v');
			writeJson('k', { a: 1 });
			remove('k');
		}).not.toThrow();
	});
});
