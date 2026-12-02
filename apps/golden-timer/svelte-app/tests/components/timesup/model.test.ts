import { expect, test } from 'vitest';
import {
	fixNext,
	followingSound,
	moveSound,
	soundId,
	volumeLevel,
	withLegacySound
} from '#lib/components/timesup/model.js';

const sound = (id: string) => ({ id, name: `${id}.mp3`, data: `data:audio/mpeg;base64,${id}` });

test('volumeLevel turns percent into a gain', () => {
	expect(volumeLevel(100)).toBe(1);
	expect(volumeLevel(5)).toBe(0.05);
});

test('fixNext keeps the saved sound while it is in the list, else the first, else none', () => {
	expect(fixNext(['a', 'b'], 'b')).toBe('b');
	expect(fixNext(['a', 'b'], 'gone')).toBe('a');
	expect(fixNext([], 'gone')).toBe('');
});

test('followingSound in order goes round the list', () => {
	const ids = ['a', 'b', 'c'];
	expect(followingSound(ids, 'a', 'order', () => 0)).toBe('b');
	expect(followingSound(ids, 'c', 'order', () => 0)).toBe('a');
	// an unknown current counts as the first
	expect(followingSound(ids, 'x', 'order', () => 0)).toBe('b');
});

test('followingSound at random never picks the same sound twice in a row', () => {
	const ids = ['a', 'b', 'c'];
	expect(followingSound(ids, 'a', 'random', () => 0)).toBe('b');
	expect(followingSound(ids, 'b', 'random', () => 0)).toBe('a');
	expect(followingSound(ids, 'b', 'random', () => 0.99)).toBe('c');
	expect(followingSound(ids, 'c', 'random', () => 0.99)).toBe('b');
});

test('followingSound with one sound or none keeps it', () => {
	expect(followingSound(['a'], 'a', 'random', () => 0.5)).toBe('a');
	expect(followingSound([], '', 'order', () => 0.5)).toBe('');
});

test('moveSound moves one place and stops at either end', () => {
	const list = [sound('a'), sound('b'), sound('c')];
	expect(moveSound(list, 'b', -1).map((each) => each.id)).toEqual(['b', 'a', 'c']);
	expect(moveSound(list, 'b', 1).map((each) => each.id)).toEqual(['a', 'c', 'b']);
	expect(moveSound(list, 'a', -1)).toBe(list);
	expect(moveSound(list, 'c', 1)).toBe(list);
	expect(moveSound(list, 'x', 1)).toBe(list);
});

test('withLegacySound turns the one sound the earlier app kept into the list', () => {
	expect(withLegacySound([], { data: 'data:x', name: 'bell.mp3' }, 'id1', 'Custom sound')).toEqual([
		{ id: 'id1', name: 'bell.mp3', data: 'data:x' }
	]);
	expect(withLegacySound([], { data: 'data:x', name: null }, 'id1', 'Custom sound')).toEqual([
		{ id: 'id1', name: 'Custom sound', data: 'data:x' }
	]);
	const list = [sound('a')];
	expect(withLegacySound(list, { data: 'data:x', name: 'bell' }, 'id1', 'Custom sound')).toBe(list);
	expect(withLegacySound([], { data: null, name: null }, 'id1', 'Custom sound')).toEqual([]);
});

test('soundId is the time in base 36 and a few random letters', () => {
	expect(soundId(36, () => 0.5)).toBe(`10${(0.5).toString(36).slice(2, 7)}`);
});
