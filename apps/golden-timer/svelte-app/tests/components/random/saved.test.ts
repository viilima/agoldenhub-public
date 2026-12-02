import { expect, test } from 'vitest';
import {
	parseAuto,
	parseHide,
	parseRange,
	parseRun,
	rangeToSave
} from '#lib/components/random/saved.js';

const json = (text: string): unknown => {
	try {
		return JSON.parse(text);
	} catch {
		return null;
	}
};
const DEFAULT = { minM: 1, minS: 30, maxM: 4, maxS: 30, repeat: false };

test('ff.timer3 as the earlier app wrote it (the inputs’ text)', () => {
	expect(
		parseRange(json('{"hide":false,"repeat":true,"minM":"0","minS":"5","maxM":"0","maxS":"20"}'))
	).toEqual({ minM: 0, minS: 5, maxM: 0, maxS: 20, repeat: true });
});

test('ff.timer3 with numbers, and values the inputs never tidied (90 s, 1.5 min)', () => {
	expect(parseRange({ minM: 0, minS: 90, maxM: 2.5, maxS: 0, repeat: false })).toEqual({
		minM: 1,
		minS: 30,
		maxM: 2,
		maxS: 0,
		repeat: false
	});
});

test('ff.timer3 missing, broken or of the wrong type: the defaults, part by part', () => {
	expect(parseRange(null)).toEqual(DEFAULT);
	expect(parseRange(json('not json'))).toEqual(DEFAULT);
	expect(parseRange(json('[1,2]'))).toEqual(DEFAULT);
	expect(parseRange({ minM: 'x', minS: '', maxM: null, maxS: true, repeat: 'yes' })).toEqual(
		DEFAULT
	);
	expect(parseRange({ maxM: '10' })).toEqual({ ...DEFAULT, maxM: 10, maxS: 30 });
});

test('rangeToSave writes the earlier app’s shape', () => {
	expect(rangeToSave({ minM: 0, minS: 5, maxM: 0, maxS: 20, repeat: true }, true)).toEqual({
		hide: true,
		repeat: true,
		minM: '0',
		minS: '5',
		maxM: '0',
		maxS: '20'
	});
});

test('hide and auto: only a saved true', () => {
	for (const parse of [parseHide, parseAuto]) {
		expect(parse(json('true'))).toBe(true);
		expect(parse(json('false'))).toBe(false);
		expect(parse(null)).toBe(false);
		expect(parse('true')).toBe(false);
	}
});

test('ff.rnd running, as the earlier app wrote it', () => {
	const saved = json(
		'{"state":"running","endAt":1767261600000,"remain":0,"total":150000,"log":"lz1abcd","owner":"pc-1","rounds":3}'
	);
	expect(parseRun(saved)).toEqual({
		state: 'running',
		endAt: 1767261600000,
		remain: 0,
		total: 150000,
		log: 'lz1abcd',
		owner: 'pc-1',
		rounds: 3
	});
});

test('ff.rnd paused, with no log or owner', () => {
	expect(
		parseRun({ state: 'paused', endAt: 5, remain: 40_000, total: 90_000, log: null, owner: null })
	).toEqual({
		state: 'paused',
		endAt: 5,
		remain: 40_000,
		total: 90_000,
		log: null,
		owner: null,
		rounds: 0
	});
});

test('ff.rnd that is nothing, broken or makes no sense: null', () => {
	expect(parseRun(null)).toBeNull();
	expect(parseRun(json('not json'))).toBeNull();
	expect(parseRun({ state: 'ringing', endAt: 5, total: 5 })).toBeNull();
	expect(parseRun({ state: 'running', endAt: '5', total: 5 })).toBeNull();
	expect(parseRun({ state: 'running', endAt: 5, total: 0 })).toBeNull();
	expect(parseRun({ state: 'paused', remain: 0, total: 5 })).toBeNull();
	expect(parseRun([1])).toBeNull();
});
