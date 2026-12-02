import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { isSetupDone, markSetupDone, paintSetupWait, veil } from '../src/setup-wait.js';

const KEY = 'test-setup-done';
const veiled = (): boolean => document.documentElement.classList.contains('agsu-wait');

beforeEach(() => {
	localStorage.clear();
	veil(false);
});
afterEach(() => {
	vi.restoreAllMocks();
});

describe('isSetupDone', () => {
	test('only once marked done', () => {
		expect(isSetupDone(KEY)).toBe(false);
		markSetupDone(KEY);
		expect(localStorage.getItem(KEY)).toBe('1');
		expect(isSetupDone(KEY)).toBe(true);
	});

	test('storage that cannot be read counts as done, so the setup never comes back forever', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('blocked');
		});
		expect(isSetupDone(KEY)).toBe(true);
	});
});

test('veil hides and shows the page', () => {
	veil(true);
	expect(veiled()).toBe(true);
	veil(false);
	expect(veiled()).toBe(false);
});

describe('paintSetupWait', () => {
	test('not done yet: the screen waits', () => {
		paintSetupWait(KEY);
		expect(veiled()).toBe(true);
	});

	test('done, or storage that cannot be read: the screen shows', () => {
		localStorage.setItem(KEY, '1');
		paintSetupWait(KEY);
		expect(veiled()).toBe(false);
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('blocked');
		});
		localStorage.clear();
		paintSetupWait(KEY);
		expect(veiled()).toBe(false);
	});
});
