import { expect, test } from 'vitest';
import { parseHistory, parseView } from '#lib/components/history/saved.js';

test('entries as the app saved them come back', () => {
	const raw = [{ id: 'k1', p: { tilt: -3, grain: 'flat' }, fav: true, t: 5, name: 'Pink' }];
	expect(parseHistory(raw)).toEqual([
		{ id: 'k1', p: { tilt: -3, grain: 'flat' }, fav: true, t: 5, name: 'Pink' }
	]);
});

test('broken entries are dropped and broken fields take a safe value', () => {
	const raw = [null, 'x', { p: {} }, { id: 'a', p: 'x', fav: 'yes', t: 'soon', name: 7 }];
	expect(parseHistory(raw)).toEqual([{ id: 'a', p: {}, fav: false, t: 0, name: '' }]);
});

test('no list gives an empty one', () => {
	expect(parseHistory(undefined)).toEqual([]);
	expect(parseHistory({ a: 1 })).toEqual([]);
});

test('the view is all or favorites', () => {
	expect(parseView('fav')).toBe('fav');
	expect(parseView('nonsense')).toBe('all');
});
