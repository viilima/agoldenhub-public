import { beforeEach, expect, test } from 'vitest';
import { store, stored } from '#lib/state/index.js';

beforeEach(() => {
	localStorage.clear();
});

test('values are JSON under the released `agoldenspecs:` keys', () => {
	store('autoSave', true);
	expect(localStorage.getItem('agoldenspecs:autoSave')).toBe('true');
	expect(stored('autoSave')).toBe(true);
});

test('nothing saved, or not JSON, is undefined', () => {
	expect(stored('level')).toBeUndefined();
	localStorage.setItem('agoldenspecs:level', '{broken');
	expect(stored('level')).toBeUndefined();
});
