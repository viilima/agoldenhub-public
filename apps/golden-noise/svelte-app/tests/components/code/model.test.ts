import { expect, test } from 'vitest';
import { codeOf, codeRead } from '#lib/components/code/model.js';
import { DEFAULTS, type SoundParams } from '#lib/components/sound/presets.js';

const custom: SoundParams = {
	...DEFAULTS,
	tilt: 2.5,
	grain: 'crackle',
	density: 731,
	low: 45,
	high: 9000,
	steep: 2,
	bass: -4.5,
	mid: 7,
	midF: 2400,
	midQ: 2.3,
	treble: -18,
	width: 63,
	space: 12,
	warmth: 77,
	bits: 9,
	hold: 4,
	level: 71
};

test('a code has the AGN1 shape: prefix and five groups of 6-5-5-5-5 characters', () => {
	expect(codeOf(DEFAULTS)).toMatch(
		/^AGN1-[0-9A-Z]{6}-[0-9A-Z]{5}-[0-9A-Z]{5}-[0-9A-Z]{5}-[0-9A-Z]{5}$/
	);
});

test('every setting comes back from its code exactly', () => {
	expect(codeRead(codeOf(custom))).toEqual(custom);
	expect(codeRead(codeOf(DEFAULTS))).toEqual(DEFAULTS);
});

test('the default sound has the code the released app shows for it (its README screenshots)', () => {
	// codes people kept or shared must keep loading: this one comes from aGoldenNoise 1.6
	const released = 'AGN1-092HNN-3AGR3-SJZHC-PBK9D-H3RDX';
	expect(codeOf(DEFAULTS)).toBe(released);
	expect(codeRead(released)).toEqual(DEFAULTS);
});

test('a code is found inside other text, such as a file name', () => {
	const code = codeOf(custom);
	expect(codeRead(`Custom ${code} noise 12h.mp3`)).toEqual(custom);
});

test('lower case, spaces or underscores for dashes, O for 0 and I or L for 1 are forgiven', () => {
	const code = codeOf(custom);
	const sloppy = code.toLowerCase().replace(/-/g, ' ').replace(/0/g, 'o').replace(/1/g, 'l');
	expect(codeRead(sloppy)).toEqual(custom);
	expect(codeRead(code.replace(/-/g, '_'))).toEqual(custom);
});

test('a typo is caught by the check character', () => {
	const code = codeOf(custom);
	const last = code.charAt(code.length - 2);
	const typo = `${code.slice(0, -2)}${last === 'A' ? 'B' : 'A'}${code.slice(-1)}`;
	expect(codeRead(typo)).toBeNull();
});

test('text without a code gives null', () => {
	expect(codeRead('')).toBeNull();
	expect(codeRead('brown noise 12h.mp3')).toBeNull();
	expect(codeRead('AGN1-ABC')).toBeNull();
});

test('values outside a setting’s range are packed at its nearest end', () => {
	const read = codeRead(codeOf({ ...DEFAULTS, width: 500, low: -3 }));
	expect(read?.width).toBe(100);
	expect(read?.low).toBe(10);
});
