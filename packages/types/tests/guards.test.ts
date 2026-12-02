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

class Thing {
	field = 1;
}

/** values that can reach a guard from a bridge, a file or a careless caller; every guard must cope with all of them */
const ODD_VALUES: readonly unknown[] = [
	undefined,
	null,
	true,
	false,
	0,
	-0,
	1,
	Number.NaN,
	Infinity,
	-Infinity,
	10n,
	'',
	'text',
	Symbol('s'),
	[],
	['a', 1],
	{},
	{ a: 1 },
	Object.create(null) as object,
	JSON.parse('{"__proto__": {"polluted": true}}') as unknown,
	new Date(0),
	new Map([['a', 1]]),
	new Set(['a']),
	/re/,
	new Error('e'),
	new Thing(),
	new String('boxed'),
	new Number(3),
	new Boolean(true),
	new Uint8Array(2),
	() => 'fn',
	Promise.resolve()
];

describe('isRecord', () => {
	test.each([
		{},
		{ a: 1 },
		Object.create(null) as object,
		new Date(),
		new Map(),
		new Set(),
		/re/,
		new Error('x'),
		new Thing(),
		new String('boxed'),
		new Uint8Array(1),
		// looks like an array, but isn't one
		{ 0: 'a', length: 1 },
		Object.create(Array.prototype) as object
	])('%o is a record (any object that is not an array)', (value) => {
		expect(isRecord(value)).toBe(true);
	});

	test.each([
		null,
		undefined,
		[],
		[1],
		new Array(3),
		new Proxy([], {}),
		'x',
		'',
		0,
		Number.NaN,
		true,
		10n,
		Symbol('s'),
		() => 0
	])('%o is not', (value) => {
		expect(isRecord(value)).toBe(false);
	});

	test('does not touch the value’s properties (no getter or proxy trap runs)', () => {
		const trapped = new Proxy(
			{},
			{
				get: () => {
					throw new Error('read');
				},
				has: () => {
					throw new Error('has');
				},
				getPrototypeOf: () => {
					throw new Error('proto');
				}
			}
		);
		expect(isRecord(trapped)).toBe(true);
	});
});

describe('prop', () => {
	test('a record gives its property', () => {
		expect(prop({ a: 1 }, 'a')).toBe(1);
		expect(prop({ a: 1 }, 'b')).toBeUndefined();
		expect(prop({ a: undefined }, 'a')).toBeUndefined();
		expect(prop({ a: null }, 'a')).toBeNull();
	});

	test('works on objects without a prototype', () => {
		const bare = Object.assign(Object.create(null) as object, { a: 'x' });
		expect(prop(bare, 'a')).toBe('x');
		expect(prop(bare, 'toString')).toBeUndefined();
	});

	test.each([null, undefined, 'abc', 3, ['a'], true, Symbol('s'), () => 0])(
		'%o gives undefined',
		(value) => {
			expect(prop(value, 'length')).toBeUndefined();
			expect(prop(value, '0')).toBeUndefined();
		}
	);

	test('a JSON "__proto__" key is an own value: read as data, nothing polluted', () => {
		const parsed: unknown = JSON.parse('{"__proto__": {"admin": true}, "name": "x"}');
		expect(prop(prop(parsed, '__proto__'), 'admin')).toBe(true);
		expect(prop({}, 'admin')).toBeUndefined();
		expect(prop(parsed, 'admin')).toBeUndefined();
		expect(Object.prototype).not.toHaveProperty('admin');
	});

	// prop reads inherited members too: it is the as* narrowing after it that makes such a read harmless
	test.each(['toString', 'constructor', 'hasOwnProperty', '__proto__'])(
		'an inherited %s shows through prop, but narrows to the fallback',
		(key) => {
			expect(prop({}, key)).toBeDefined();
			expect(asString(prop({}, key))).toBe('');
			expect(asNumber(prop({}, key))).toBe(0);
			expect(asBoolean(prop({}, key))).toBe(false);
			expect(asStrings(prop({}, key))).toEqual([]);
		}
	);

	test('a getter is read (only objects made in-process have them; JSON and IPC never do)', () => {
		const withGetter = {
			get a() {
				return 'got';
			}
		};
		expect(prop(withGetter, 'a')).toBe('got');
	});

	test('reads through nested values without throwing on a missing level', () => {
		const answer: unknown = { commit: { message: 'fix' } };
		expect(prop(prop(answer, 'commit'), 'message')).toBe('fix');
		expect(prop(prop(answer, 'nothing'), 'message')).toBeUndefined();
		expect(prop(prop(null, 'commit'), 'message')).toBeUndefined();
	});
});

describe('errorMessage', () => {
	test.each([
		[new TypeError('bad'), 'bad'],
		[new Error(''), ''],
		[new DOMException('timed out', 'TimeoutError'), 'timed out'],
		[new AggregateError([], 'many'), 'many'],
		[Object.assign(new Error('with code'), { code: 'ENOENT' }), 'with code']
	])('an Error gives its message: %o', (error, expected) => {
		expect(errorMessage(error)).toBe(expected);
	});

	test.each([
		['text', 'text'],
		['', ''],
		[42, '42'],
		[Number.NaN, 'NaN'],
		[10n, '10'],
		[true, 'true'],
		[null, 'null'],
		[undefined, 'undefined'],
		[Symbol('s'), 'Symbol(s)'],
		[['a', 'b'], 'a,b']
	])('a thrown %o reads as %j', (value, expected) => {
		expect(errorMessage(value)).toBe(expected);
	});

	test('an error made in a subclass keeps its message', () => {
		class AppError extends Error {
			override name = 'AppError';
		}
		expect(errorMessage(new AppError('nope'))).toBe('nope');
	});

	// BUG: errorMessage runs inside catch blocks all over the repo (and on a host's `answer.error` in the page's
	// bridge), so it must not throw itself. String() throws for an object without a usable toString, which JSON can
	// make ({"toString": 1}) and so can Object.create(null).
	test.fails('never throws, even for an object whose toString is not a function', () => {
		const fromJson: unknown = JSON.parse('{"toString": 1, "message": "x"}');
		expect(() => errorMessage(fromJson)).not.toThrow();
	});

	test.fails('never throws, even for an object without a prototype', () => {
		expect(() => errorMessage(Object.create(null))).not.toThrow();
	});
});

describe('errorCode and errorName', () => {
	test('read code and name of an error', () => {
		const e = Object.assign(new Error('x'), { code: 'ENOENT' });
		expect(errorCode(e)).toBe('ENOENT');
		expect(errorName(e)).toBe('Error');
		expect(errorName(new TypeError('x'))).toBe('TypeError');
		expect(errorName(new DOMException('x', 'TimeoutError'))).toBe('TimeoutError');
	});

	test('a plain object (an error sent over a bridge as JSON) works too', () => {
		const sent: unknown = JSON.parse('{"code": "EBUSY", "name": "SystemError"}');
		expect(errorCode(sent)).toBe('EBUSY');
		expect(errorName(sent)).toBe('SystemError');
	});

	test.each([
		new Error('x'),
		{ code: 13, name: 7 },
		{ code: null, name: ['TypeError'] },
		{ code: new String('ENOENT') },
		'ENOENT',
		null,
		undefined,
		[]
	])('%o: missing or not a string gives ""', (value) => {
		expect(errorCode(value)).toBe('');
		if (!(value instanceof Error)) expect(errorName(value)).toBe('');
	});
});

describe('asString', () => {
	test('a string comes back as it is, even empty', () => {
		expect(asString('a')).toBe('a');
		expect(asString('', 'fallback')).toBe('');
		expect(asString(' \n')).toBe(' \n');
	});

	test.each([1, null, undefined, ['a'], new String('a'), Symbol('a'), { toString: () => 'a' }])(
		'%o gives the fallback ("" by default)',
		(value) => {
			expect(asString(value)).toBe('');
			expect(asString(value, 'x')).toBe('x');
		}
	);
});

describe('asNumber', () => {
	test.each([0, -2.5, Number.MAX_VALUE, Number.MIN_VALUE, -Number.MAX_SAFE_INTEGER])(
		'the finite number %d comes back as it is',
		(value) => {
			expect(asNumber(value, 9)).toBe(value);
		}
	);

	test('-0 stays -0', () => {
		expect(Object.is(asNumber(-0, 5), -0)).toBe(true);
	});

	test.each([
		Number.NaN,
		Infinity,
		-Infinity,
		'3',
		'',
		null,
		undefined,
		true,
		3n,
		new Number(3),
		[3],
		new Date(0)
	])('%o gives the fallback', (value) => {
		expect(asNumber(value)).toBe(0);
		expect(asNumber(value, 7)).toBe(7);
	});
});

describe('asBoolean', () => {
	test('a boolean comes back as it is', () => {
		expect(asBoolean(true)).toBe(true);
		expect(asBoolean(false, true)).toBe(false);
	});

	test.each([1, 0, 'true', 'false', '', null, undefined, {}, new Boolean(true), [true]])(
		'%o gives the fallback',
		(value) => {
			expect(asBoolean(value)).toBe(false);
			expect(asBoolean(value, true)).toBe(true);
		}
	);
});

describe('asStrings', () => {
	test('keeps the strings of an array, in order, empty ones too', () => {
		expect(asStrings(['a', 1, '', 'b', null, {}, 'c'])).toEqual(['a', '', 'b', 'c']);
	});

	test('drops what only looks like a string: boxed strings, nested arrays, holes', () => {
		// eslint-disable-next-line no-sparse-arrays -- a hole is what is being tested
		const sparse = ['a', , 'b'];
		expect(asStrings(sparse)).toEqual(['a', 'b']);
		expect(asStrings([new String('x'), ['y'], Symbol('z'), 'ok'])).toEqual(['ok']);
	});

	test('gives a new array: changing it leaves the input alone', () => {
		const input = ['a', 'b'];
		const out = asStrings(input);
		expect(out).not.toBe(input);
		out.push('c');
		expect(input).toEqual(['a', 'b']);
	});

	test.each(['abc', { 0: 'a', length: 1 }, new Set(['a']), new Map(), undefined, null, 3])(
		'%o (not an array) gives []',
		(value) => {
			expect(asStrings(value)).toEqual([]);
		}
	);
});

describe('every guard on every odd value', () => {
	test.each(ODD_VALUES)('%o: no throw, and the promised type', (value) => {
		expect(typeof isRecord(value)).toBe('boolean');
		expect(() => prop(value, 'a')).not.toThrow();
		expect(typeof asString(value)).toBe('string');
		expect(Number.isFinite(asNumber(value))).toBe(true);
		expect(typeof asBoolean(value)).toBe('boolean');
		const strings = asStrings(value);
		expect(Array.isArray(strings)).toBe(true);
		expect(strings.every((s) => typeof s === 'string')).toBe(true);
		expect(typeof errorCode(value)).toBe('string');
		expect(typeof errorName(value)).toBe('string');
	});

	test('isRecord and Array.isArray never both say yes', () => {
		for (const value of ODD_VALUES) {
			expect(isRecord(value) && Array.isArray(value)).toBe(false);
		}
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
