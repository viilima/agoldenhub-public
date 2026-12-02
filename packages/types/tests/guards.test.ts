import { describe, expect, test } from 'vitest';
import {
	asBoolean,
	asNumber,
	asString,
	asStrings,
	errorCode,
	errorMessage,
	errorName,
	isKeyOf,
	isRecord,
	prop
} from '../src/guards.js';

describe('isRecord', () => {
	test.each([{}, { a: 1 }, Object.create(null) as object, new Date()])(
		'%j is a record',
		(value) => {
			expect(isRecord(value)).toBe(true);
		}
	);

	test.each([null, undefined, [], [1], 'x', 0, () => 0])('%j is not', (value) => {
		expect(isRecord(value)).toBe(false);
	});
});

describe('errorMessage', () => {
	test('an Error gives its message', () => {
		expect(errorMessage(new TypeError('bad'))).toBe('bad');
	});

	test.each([
		['text', 'text'],
		[42, '42'],
		[null, 'null'],
		[undefined, 'undefined']
	])('a thrown %j reads as %j', (value, expected) => {
		expect(errorMessage(value)).toBe(expected);
	});
});

describe('asString', () => {
	test('a string comes back as it is, even empty', () => {
		expect(asString('a')).toBe('a');
		expect(asString('', 'fallback')).toBe('');
	});

	test('anything else gives the fallback ("" by default)', () => {
		expect(asString(1)).toBe('');
		expect(asString(null, 'x')).toBe('x');
		expect(asString(['a'])).toBe('');
	});
});

describe('asNumber', () => {
	test('a finite number comes back as it is', () => {
		expect(asNumber(0, 9)).toBe(0);
		expect(asNumber(-2.5)).toBe(-2.5);
	});

	test.each([Number.NaN, Infinity, -Infinity, '3', null, undefined])(
		'%j gives the fallback',
		(value) => {
			expect(asNumber(value)).toBe(0);
			expect(asNumber(value, 7)).toBe(7);
		}
	);
});

describe('asStrings', () => {
	test('keeps the strings of an array, in order', () => {
		expect(asStrings(['a', 1, 'b', null, {}, 'c'])).toEqual(['a', 'b', 'c']);
	});

	test('not an array: empty', () => {
		expect(asStrings('abc')).toEqual([]);
		expect(asStrings({ 0: 'a', length: 1 })).toEqual([]);
		expect(asStrings(undefined)).toEqual([]);
	});
});

describe('asBoolean', () => {
	test('a boolean comes back as it is', () => {
		expect(asBoolean(true)).toBe(true);
		expect(asBoolean(false, true)).toBe(false);
	});

	test.each([1, 'true', null, undefined, {}])('%j gives the fallback', (value) => {
		expect(asBoolean(value)).toBe(false);
		expect(asBoolean(value, true)).toBe(true);
	});
});

describe('prop', () => {
	test('a record gives its property', () => {
		expect(prop({ a: 1 }, 'a')).toBe(1);
		expect(prop({ a: 1 }, 'b')).toBeUndefined();
	});

	test.each([null, undefined, 'abc', 3, ['a']])('%j gives undefined', (value) => {
		expect(prop(value, 'length')).toBeUndefined();
	});
});

describe('errorCode and errorName', () => {
	test('read code and name of an error', () => {
		const e = Object.assign(new Error('x'), { code: 'ENOENT' });
		expect(errorCode(e)).toBe('ENOENT');
		expect(errorName(new TypeError('x'))).toBe('TypeError');
		expect(errorName(new DOMException('x', 'TimeoutError'))).toBe('TimeoutError');
	});

	test('missing or not a string: empty', () => {
		expect(errorCode(new Error('x'))).toBe('');
		expect(errorCode({ code: 13 })).toBe('');
		expect(errorCode('ENOENT')).toBe('');
		expect(errorName(null)).toBe('');
	});
});

describe('isKeyOf', () => {
	const table = { full: 'The drive is full.', '-3': 'Balanced' };
	test.each(['full', '-3'])('%s is one of the table’s keys', (key) => {
		expect(isKeyOf(table, key)).toBe(true);
	});
	test.each(['write', 'toString', '__proto__'])('%s isn’t', (key) => {
		expect(isKeyOf(table, key)).toBe(false);
	});
});
