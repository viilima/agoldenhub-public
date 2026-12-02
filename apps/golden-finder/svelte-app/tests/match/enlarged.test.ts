import { describe, expect, test } from 'vitest';
import {
	luminance,
	meanLoss,
	needsEnlargedCheck,
	pieceOf,
	verdictOf
} from '#lib/match/enlarged.js';

describe('pieceOf', () => {
	test('takes a 512 px square from the middle of a big picture', () => {
		expect(pieceOf(2000, 1000)).toEqual({ x: 744, y: 244, n: 512 });
	});

	test('rounds the piece down to a multiple of 8', () => {
		expect(pieceOf(100, 300)).toEqual({ x: 2, y: 102, n: 96 });
	});

	test('gives up on pictures under 96 px on their short side', () => {
		expect(pieceOf(95, 4000)).toBeNull();
	});

	test('centres the piece when rounding down to 8 leaves less than the short side', () => {
		expect(pieceOf(103, 103)).toEqual({ x: 3, y: 3, n: 96 });
	});
});

describe('luminance', () => {
	test('weighs red, green and blue and ignores alpha', () => {
		const grey = luminance(new Uint8ClampedArray([255, 0, 0, 0, 0, 0, 255, 255]));
		expect([...grey].map((v) => Math.round(v * 1000) / 1000)).toEqual([76.245, 29.07]);
	});
});

describe('meanLoss', () => {
	test('is the mean absolute difference', () => {
		expect(meanLoss([10, 20, 30, 40], [12, 18, 30, 44])).toBe(2);
	});

	test('is 0 for identical arrays', () => {
		expect(meanLoss([5, 6], [5, 6])).toBe(0);
	});
});

describe('verdictOf', () => {
	test('a copy that loses little at its finest scale and falls slowly looks enlarged', () => {
		expect(verdictOf(0.5, 2, 4)).toEqual({ e1: 0.5, fall: 0.125, soft: true });
	});

	test('a copy with real fine detail does not look enlarged', () => {
		expect(verdictOf(3, 3, 3).soft).toBe(false);
	});

	test('a big first-scale loss is real detail even when losses fall slowly', () => {
		expect(verdictOf(0.8, 4, 8).soft).toBe(false);
	});

	test('a flat piece divides by the floor, not by zero', () => {
		expect(verdictOf(0, 0, 0)).toEqual({ e1: 0, fall: 0, soft: true });
	});

	test('a fall of exactly 0.42 is not soft', () => {
		expect(verdictOf(0.42, 1, 1).soft).toBe(false);
	});
});

describe('needsEnlargedCheck', () => {
	test('checks copies of the same picture 1.25 times bigger or more', () => {
		expect([needsEnlargedCheck('same', 1.25), needsEnlargedCheck('mirror', 2)]).toEqual([
			true,
			true
		]);
	});

	test('skips copies under 1.25 times bigger', () => {
		expect(needsEnlargedCheck('same', 1.24)).toBe(false);
	});

	test('skips crops and edits', () => {
		expect((['wider', 'part', 'edited'] as const).some((k) => needsEnlargedCheck(k, 3))).toBe(
			false
		);
	});
});
