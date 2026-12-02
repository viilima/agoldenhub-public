import { expect, test } from 'vitest';
import { readChange, readFolder } from '#lib/components/savedir/model.js';

test('a folder answer is read; one naming no folder is null', () => {
	expect(readFolder({ dir: '/home/me/aGolden', custom: true })).toEqual({
		dir: '/home/me/aGolden',
		custom: true
	});
	expect(readFolder({ dir: 'C:\\x', custom: 'yes' })).toEqual({ dir: 'C:\\x', custom: false });
	expect(readFolder({ custom: true })).toBeNull();
	expect(readFolder(null)).toBeNull();
	expect(readFolder('dir')).toBeNull();
});

test('a change says the folder, how many files moved and how many could not', () => {
	expect(readChange({ dir: '/d', custom: true, moved: 3, failed: 1 })).toEqual({
		kind: 'changed',
		folder: { dir: '/d', custom: true },
		moved: 3,
		failed: 1
	});
	// Android sends no failed count
	expect(readChange({ dir: '/d', custom: true, moved: 3 })).toMatchObject({ failed: 0 });
});

test('a moved count that is no whole number above zero is none', () => {
	for (const moved of [undefined, -2, 1.5, '4', Number.NaN])
		expect(readChange({ dir: '/d', custom: false, moved })).toMatchObject({ moved: 0 });
});

test('a closed picker is cancelled; anything else is null', () => {
	expect(readChange({ cancelled: true })).toEqual({ kind: 'cancelled' });
	expect(readChange({ cancelled: 'true' })).toBeNull();
	expect(readChange({})).toBeNull();
	expect(readChange(undefined)).toBeNull();
});
