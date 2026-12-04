import { expect, test } from 'vitest';
import {
	ago,
	describe as describeSound,
	paramsOf,
	remember,
	signature
} from '#lib/components/history/model.js';
import type { HistoryEntry } from '#lib/components/history/saved.js';
import { texts } from '#lib/components/history/texts.js';
import { DEFAULTS } from '#lib/components/sound/presets.js';
import { texts as sound } from '#lib/components/sound/texts.js';

const entry = (id: string, tilt: number, fav = false): HistoryEntry => ({
	id,
	p: { ...DEFAULTS, tilt },
	fav,
	t: 0,
	name: `n${id}`
});

test('the loudness in the file is not part of what makes a sound the same', () => {
	expect(signature({ ...DEFAULTS, level: 50 })).toBe(signature(DEFAULTS));
	expect(signature({ ...DEFAULTS, tilt: 0 })).not.toBe(signature(DEFAULTS));
});

test('a new sound goes on top, named, without the loudness', () => {
	const list = remember([], { ...DEFAULTS, tilt: -3 }, 'Pink', 1000, () => 0);
	expect(list).toHaveLength(1);
	expect(list[0]).toMatchObject({
		id: `${(1000).toString(36)}00000`,
		fav: false,
		t: 1000,
		name: 'Pink'
	});
	expect(list[0]?.p.level).toBeUndefined();
});

test('a sound already there moves to the top and keeps its name, id and star', () => {
	const list = [entry('a', 0), entry('b', -3, true)];
	const next = remember(list, { ...DEFAULTS, tilt: -3 }, 'Pink', 5);
	expect(next.map((e) => e.id)).toEqual(['b', 'a']);
	expect(next[0]).toMatchObject({ name: 'nb', fav: true, t: 5 });
});

test('favorites are kept for good; of the rest only the newest 50', () => {
	const list = [
		entry('fav', 99, true),
		...Array.from({ length: 60 }, (_, i) => entry(`e${i}`, i / 10))
	];
	const next = remember(list, { ...DEFAULTS, tilt: -9.5 }, 'x', 1);
	expect(next.filter((e) => !e.fav)).toHaveLength(50);
	expect(next.some((e) => e.id === 'fav')).toBe(true);
	expect(next[0]?.name).toBe('x');
});

test('an entry’s settings have the defaults under them', () => {
	expect(paramsOf({ id: 'a', p: { tilt: 0 }, fav: false, t: 0, name: '' })).toEqual({
		...DEFAULTS,
		tilt: 0
	});
});

test('the description lists what differs from plain noise', () => {
	expect(describeSound(DEFAULTS, texts.parts, sound.grains)).toBe('-6 dB/oct · low cut 20 Hz');
	expect(
		describeSound(
			{
				...DEFAULTS,
				tilt: 3,
				grain: 'velvet',
				low: 10,
				high: 8000,
				bass: 2,
				space: 10,
				bits: 8
			},
			texts.parts,
			sound.grains
		)
	).toBe('+3 dB/oct · velvet · high cut 8.0 kHz · bass +2 dB · space 10% · lo-fi');
});

test('how long ago: now, minutes, hours, then the date', () => {
	const min = 60000;
	expect(ago(0, 30000)).toEqual({ unit: 'now' });
	expect(ago(0, 5 * min)).toEqual({ unit: 'min', n: 5 });
	expect(ago(0, 125 * min)).toEqual({ unit: 'h', n: 2 });
	expect(ago(7, 2000 * min)).toEqual({ unit: 'date', at: 7 });
});
