import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import {
	newId,
	savedFrom,
	savedBoolean,
	savedList,
	savedListById,
	savedNumber,
	savedNumberText,
	savedObject,
	savedPick,
	savedRecord,
	savedText,
	savedTrue
} from '../src/saved.js';

describe('scalars', () => {
	it.each([
		['a', 'a'],
		['', ''],
		[1, '-'],
		[null, '-'],
		[undefined, '-']
	])('savedText(%j) is %j', (stored, expected) => {
		expect(v.parse(savedText('-'), stored)).toBe(expected);
	});

	it.each([
		[3, 3],
		[-1.5, -1.5],
		[Number.NaN, 7],
		[Number.POSITIVE_INFINITY, 7],
		['3', 7],
		[null, 7]
	])('savedNumber(%j) is %j', (stored, expected) => {
		expect(v.parse(savedNumber(7), stored)).toBe(expected);
	});

	it.each([
		[3, 3],
		['3', 3],
		[' 1.5 ', 1.5],
		['', 7],
		['  ', 7],
		['x', 7],
		[Number.NaN, 7],
		[Number.POSITIVE_INFINITY, 7],
		[null, 7]
	])('savedNumberText(%j) is %j', (stored, expected) => {
		expect(v.parse(savedNumberText(7), stored)).toBe(expected);
	});

	it.each([
		[true, true],
		[false, false],
		['true', true],
		[1, true]
	])('savedBoolean(%j) with fallback true is %j', (stored, expected) => {
		expect(v.parse(savedBoolean(true), stored)).toBe(expected);
	});

	it.each([
		[true, true],
		[false, false],
		['true', false],
		[1, false],
		[undefined, false]
	])('savedTrue(%j) is %j', (stored, expected) => {
		expect(v.parse(savedTrue, stored)).toBe(expected);
	});

	it('savedPick keeps a listed option, else the fallback', () => {
		const pick = savedPick(['a', 'b'], 'a');
		expect(v.parse(pick, 'b')).toBe('b');
		expect(v.parse(pick, 'c')).toBe('a');
		expect(v.parse(pick, 1)).toBe('a');
	});
});

const item = v.object({ id: v.pipe(v.string(), v.minLength(1)), n: savedNumber() });

describe('savedList', () => {
	it('is [] for anything but a list', () => {
		for (const stored of [null, undefined, 'x', 1, { id: 'a' }])
			expect(v.parse(savedList(item), stored)).toEqual([]);
	});

	it('drops the items the item schema rejects, in order', () => {
		expect(v.parse(savedList(item), [{ id: 'a', n: 1 }, 'x', { id: '' }, { id: 'b' }])).toEqual([
			{ id: 'a', n: 1 },
			{ id: 'b', n: 0 }
		]);
	});

	it('gives a new [] each time', () => {
		const list = savedList(item);
		expect(v.parse(list, null)).not.toBe(v.parse(list, null));
	});
});

describe('savedListById', () => {
	it('keeps the first item with each id', () => {
		expect(
			v.parse(savedListById(item), [
				{ id: 'a', n: 1 },
				{ id: 'b', n: 2 },
				{ id: 'a', n: 3 }
			])
		).toEqual([
			{ id: 'a', n: 1 },
			{ id: 'b', n: 2 }
		]);
	});

	it('is [] for anything but a list', () => {
		expect(v.parse(savedListById(item), { a: 1 })).toEqual([]);
	});
});

describe('newId', () => {
	it('is the time in base 36 and five random characters', () => {
		expect(newId(36 ** 3, () => 0)).toBe('100000000');
		expect(newId(35, () => 0.999)).toBe('zzzzzz');
	});

	it('differs within one millisecond', () => {
		expect(newId(1000)).not.toBe(newId(1000));
	});
});

describe('savedRecord', () => {
	it('takes a plain object only', () => {
		expect(v.is(savedRecord, { a: 1 })).toBe(true);
		for (const stored of [null, [], [1], 'x', 1]) expect(v.is(savedRecord, stored)).toBe(false);
	});
});

describe('savedObject', () => {
	const object = savedObject({ a: savedText('-'), b: savedNumber(2) });

	it('reads each field, its default when missing or wrong, and leaves out the rest', () => {
		expect(v.parse(object, { a: 'x', b: 'y', c: 3 })).toEqual({ a: 'x', b: 2 });
	});

	it('is every default for anything but a plain object', () => {
		for (const stored of [null, undefined, 'x', [{ a: 'x' }]])
			expect(v.parse(object, stored)).toEqual({ a: '-', b: 2 });
	});
});

describe('savedFrom', () => {
	it('reads any value, and gives `missing` for a field the object lacks', () => {
		const object = savedObject({ n: savedFrom((x) => (typeof x === 'number' ? x : -1), -2) });
		expect(v.parse(object, { n: 3 })).toEqual({ n: 3 });
		expect(v.parse(object, { n: 'x' })).toEqual({ n: -1 });
		expect(v.parse(object, {})).toEqual({ n: -2 });
	});

	it('gives each field-reading schema its default when the field is missing', () => {
		const object = savedObject({
			a: savedTrue,
			b: savedPick(['x', 'y'], 'y'),
			c: savedNumberText(4)
		});
		expect(v.parse(object, {})).toEqual({ a: false, b: 'y', c: 4 });
	});
});
