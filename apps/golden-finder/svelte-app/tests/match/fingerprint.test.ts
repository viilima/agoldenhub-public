import { describe, expect, test } from 'vitest';
import { NO_MATCH, T_CROP, T_EDIT, T_SAME } from '#lib/match/data.js';
import {
	findWindow,
	fingerprintOf,
	hamming,
	hashOf,
	miniFrom,
	relate,
	type Mini
} from '#lib/match/fingerprint.js';
import { blobs, draw, grid, noise, patched } from './fixtures.js';

const scene = blobs(3);
const input = fingerprintOf(miniFrom(draw(scene, 96, 64)));
const mini = (p: Parameters<typeof miniFrom>[0]): Mini => miniFrom(p);

describe('miniFrom', () => {
	test('sums grey values above and to the left of each pixel', () => {
		const m = miniFrom(grid(2, 2, (x, y) => (y * 2 + x) * 10));
		expect([m.w, m.h, [...m.sat]]).toEqual([2, 2, [0, 0, 0, 0, 0, 10, 0, 20, 60]]);
	});

	test('lays see-through pixels over white', () => {
		const m = miniFrom(draw(() => 0, 1, 1, undefined, { alpha: 0 }));
		expect(m.sat[3]).toBeCloseTo(255);
	});

	test('weighs red, green and blue as the eye does', () => {
		const m = miniFrom({ width: 1, height: 1, data: new Uint8ClampedArray([100, 200, 50, 255]) });
		expect(m.sat[3]).toBeCloseTo(100 * 0.299 + 200 * 0.587 + 50 * 0.114);
	});
});

describe('hashOf', () => {
	test('a flat picture has no darker-than-the-right cell', () => {
		expect([...hashOf(mini(grid(40, 40, () => 0)))]).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
	});

	test('a picture getting lighter to the right answers yes everywhere', () => {
		expect([...hashOf(mini(grid(85, 64, (x) => x * 3)))]).toEqual(Array(8).fill(0xffffffff));
	});

	test('the mirror fingerprint of a picture is the fingerprint of its mirror image', () => {
		const m = mini(draw(scene, 85, 64));
		const mirrored = mini(draw(scene, 85, 64, undefined, { flip: true }));
		expect(hamming(hashOf(m, undefined, true), hashOf(mirrored))).toBe(0);
	});

	test('a window fingerprints only that part of the picture', () => {
		const whole = mini(draw(scene, 120, 80));
		const part = mini(draw(scene, 60, 40, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }));
		expect(hamming(hashOf(whole, { x: 60, y: 40, w: 60, h: 40 }), hashOf(part))).toBeLessThan(10);
	});
});

describe('hamming', () => {
	const zero = new Uint32Array(8);

	test('is 0 for the same fingerprint', () => {
		expect(hamming(input.hash, input.hash)).toBe(0);
	});

	test('counts every one of the 256 bits', () => {
		expect(hamming(zero, new Uint32Array(8).fill(0xffffffff))).toBe(256);
	});

	test('counts a single differing bit, high bits included', () => {
		const one = new Uint32Array(8);
		one[7] = 0x80000000;
		expect(hamming(zero, one)).toBe(1);
	});
});

describe('findWindow', () => {
	test('finds where a crop sits in the bigger picture and how big it is', () => {
		const crop = fingerprintOf(mini(draw(scene, 96, 64, { x: 0.2, y: 0.2, w: 0.6, h: 0.6 })));
		const found = findWindow(input, 1.5, crop.hash);
		expect([found.d <= T_CROP, found.s, found.fx, found.fy]).toEqual([true, 0.6, 0.5, 0.5]);
	});

	test('finds nothing close in an unrelated picture', () => {
		expect(findWindow(mini(noise(1, 96, 64)), 1.5, input.hash).d).toBeGreaterThan(T_EDIT);
	});

	test('reports no match when the picture has no window big enough to fingerprint', () => {
		expect(findWindow(mini(noise(1, 12, 12)), 1, input.hash)).toEqual({
			d: NO_MATCH,
			s: 1,
			fx: 0,
			fy: 0
		});
	});
});

describe('relate', () => {
	test('a bigger copy of the same picture is the same', () => {
		expect(relate(input, mini(draw(scene, 300, 200)), false)?.kind).toBe('same');
	});

	test('a brighter copy is still the same', () => {
		const r = relate(input, mini(draw(scene, 96, 64, undefined, { shift: 25 })), false);
		expect(r?.kind === 'same' && r.d <= T_SAME).toBe(true);
	});

	test('a mirrored copy is a mirror', () => {
		expect(relate(input, mini(draw(scene, 96, 64, undefined, { flip: true })), false)).toEqual({
			kind: 'mirror',
			d: 0
		});
	});

	test('without loose matching a crop is not reported', () => {
		const wider = mini(draw(scene, 96, 64, { x: -0.3, y: -0.3, w: 1.6, h: 1.6 }));
		expect(relate(input, wider, false)).toBeNull();
	});

	test('with loose matching a picture the input is a part of is wider', () => {
		const wider = mini(draw(scene, 96, 64, { x: -0.3, y: -0.3, w: 1.6, h: 1.6 }));
		const r = relate(input, wider, true);
		expect([r?.kind, r?.part]).toEqual(['wider', 0.64]);
	});

	test('with loose matching a crop of the input is a part', () => {
		const crop = mini(draw(scene, 96, 64, { x: 0.2, y: 0.2, w: 0.6, h: 0.6 }));
		const r = relate(input, crop, true);
		expect([r?.kind, r?.part]).toEqual(['part', 0.6]);
	});

	test('a copy of another shape counts as wider when its full width matches', () => {
		const r = relate(input, mini(draw(scene, 104, 64)), true);
		expect([r?.kind, r?.part]).toEqual(['wider', 1]);
	});

	test('with loose matching a retouched copy is edited', () => {
		const r = relate(input, mini(patched(scene, blobs(53), 96, 64, 0.4)), true);
		expect(r?.kind === 'edited' && r.d > T_CROP && r.d <= T_EDIT).toBe(true);
	});

	test('a retouched copy of a slightly other shape is still edited', () => {
		const retouched = fingerprintOf(mini(patched(scene, blobs(53), 96, 64, 0.4)));
		expect(relate(retouched, mini(draw(scene, 104, 64)), true)?.kind).toBe('edited');
	});

	test('a retouched copy of a clearly other shape is not related', () => {
		const retouched = fingerprintOf(mini(patched(scene, blobs(53), 96, 64, 0.4)));
		expect(relate(retouched, mini(draw(scene, 115, 64)), true)).toBeNull();
	});

	test('a copy changed too much is not related', () => {
		const changed = fingerprintOf(mini(patched(blobs(1), blobs(51), 96, 64, 0.5)));
		expect(relate(changed, mini(draw(blobs(1), 101, 64)), true)).toBeNull();
	});

	test('unrelated noise is not related', () => {
		expect(relate(input, mini(noise(7, 96, 64)), true)).toBeNull();
	});

	test('the same picture in another shape is not the same without loose matching', () => {
		expect(relate(input, mini(draw(scene, 104, 64)), false)).toBeNull();
	});
});
