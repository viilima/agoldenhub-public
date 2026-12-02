import { describe, expect, test } from 'vitest';
import { DEFAULT_OPTIONS } from '#lib/components/options/data.js';
import { parseOptions, toSaved } from '#lib/components/options/saved.js';

describe('parseOptions', () => {
	test('nothing saved, null, a string or an array: every setting off, Normal, by size', () => {
		for (const raw of [undefined, null, 'x', [1]])
			expect(parseOptions(raw)).toEqual(DEFAULT_OPTIONS);
	});
	test("the released app's shape is read as it is", () => {
		const raw = {
			pages: true,
			loose: false,
			small: true,
			auto: false,
			save: true,
			depth: 'deep',
			sort: 'match',
			ai: false,
			hist: true,
			eng: { yandex: true, google: false, bing: true, tineye: false, saucenao: false, iqdb: true }
		};
		const o = parseOptions(raw);
		expect([o.pages, o.small, o.save, o.hist, o.depth, o.sort]).toEqual([
			true,
			true,
			true,
			true,
			'deep',
			'match'
		]);
		expect(o.eng).toEqual(raw.eng);
	});
	test('wrong types take their defaults; unknown depths and sorts too', () => {
		const o = parseOptions({ pages: 'yes', depth: 'far', sort: 7, eng: { yandex: 1, bing: true } });
		expect([o.pages, o.depth, o.sort, o.eng.yandex, o.eng.bing]).toEqual([
			false,
			'normal',
			'size',
			false,
			true
		]);
	});
	test('an older shape with no eng: every engine off', () => {
		expect(parseOptions({ pages: true }).eng).toEqual(DEFAULT_OPTIONS.eng);
	});
});

test('toSaved keeps fields this version does not know (ai), the settings win over them', () => {
	expect(toSaved({ ...DEFAULT_OPTIONS, pages: true }, { ai: true, pages: false })).toMatchObject({
		ai: true,
		pages: true
	});
	expect(toSaved(DEFAULT_OPTIONS, 'broken')).toEqual({ ...DEFAULT_OPTIONS });
});
