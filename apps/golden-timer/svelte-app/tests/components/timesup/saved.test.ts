import { expect, test } from 'vitest';
import {
	parseAwake,
	parseFlash,
	parseNext,
	parseOrder,
	parseSoundList,
	parseVolume
} from '#lib/components/timesup/saved.js';

const json = (text: string): unknown => {
	try {
		return JSON.parse(text);
	} catch {
		return null;
	}
};

test('flash and keep awake: only a saved true turns them on', () => {
	for (const parse of [parseFlash, parseAwake]) {
		expect(parse(json('true'))).toBe(true);
		expect(parse(json('false'))).toBe(false);
		expect(parse(null)).toBe(false);
		expect(parse(json('not json'))).toBe(false);
		expect(parse('true')).toBe(false);
		expect(parse(1)).toBe(false);
	}
});

test('volume: the saved percent, kept within 5–100', () => {
	expect(parseVolume(json('60'))).toBe(60);
	expect(parseVolume(json('"40"'))).toBe(40);
	expect(parseVolume(json('0'))).toBe(5);
	expect(parseVolume(json('250'))).toBe(100);
});

test('volume: nothing saved or something broken is full volume', () => {
	expect(parseVolume(null)).toBe(100);
	expect(parseVolume(json('not json'))).toBe(100);
	expect(parseVolume(json('"loud"'))).toBe(100);
	expect(parseVolume(json('""'))).toBe(100);
	expect(parseVolume(json('{"v":3}'))).toBe(100);
	expect(parseVolume(true)).toBe(100);
});

test('order: random only when it says so', () => {
	expect(parseOrder(json('"random"'))).toBe('random');
	expect(parseOrder(json('"order"'))).toBe('order');
	expect(parseOrder(null)).toBe('order');
	expect(parseOrder(json('3'))).toBe('order');
});

test('next: an id, or none', () => {
	expect(parseNext(json('"lz1abcd"'))).toBe('lz1abcd');
	expect(parseNext(null)).toBe('');
	expect(parseNext(json('7'))).toBe('');
});

test('the sound list as the earlier app stored it', () => {
	const today = [
		{ id: 'a', name: 'bell.mp3', data: 'data:audio/mpeg;base64,AA' },
		{ id: 'b', name: 'gong.ogg', data: 'data:audio/ogg;base64,BB' }
	];
	expect(parseSoundList(today)).toEqual(today);
});

test('the sound list drops entries without an id or a data: sound, and anything that is no list', () => {
	expect(
		parseSoundList([
			{ id: 'a', data: 'data:x' },
			{ id: '', name: 'x', data: 'data:y' },
			{ id: 'c', name: 'no sound' },
			{ id: 'd', name: 'elsewhere', data: 'https://example.com/a.mp3' },
			null,
			'text',
			[1]
		])
	).toEqual([{ id: 'a', name: '', data: 'data:x' }]);
	expect(parseSoundList(null)).toEqual([]);
	expect(parseSoundList(json('not json'))).toEqual([]);
	expect(parseSoundList({ list: [] })).toEqual([]);
});
