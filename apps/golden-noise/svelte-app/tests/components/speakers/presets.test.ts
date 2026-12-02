import { describe, expect, test } from 'vitest';
import {
	BIG_WOOFER,
	DEFAULT_MODEL,
	LOW_BIGGEST,
	LOW_BY_WOOFER,
	LOW_MAX,
	LOW_MIN,
	LOW_UNKNOWN,
	MODELS,
	SAFE,
	SAFE_BASS_LOW,
	SMALL_WOOFER
} from '#lib/components/speakers/presets.js';

// the speaker rules' data: bigger woofers go lower, every limit is a value the speaker settings accept

describe('lowest note by woofer size', () => {
	test('sizes grow and notes fall, row by row', () => {
		const ordered = LOW_BY_WOOFER.every(([size, hz], i) => {
			const prev = LOW_BY_WOOFER[i - 1];
			return prev === undefined || (size > prev[0] && hz < prev[1]);
		});
		expect(ordered).toBe(true);
	});

	test('the biggest woofers go lower than the last row', () => {
		expect(LOW_BIGGEST).toBeLessThan(LOW_BY_WOOFER.at(-1)?.[1] ?? 0);
	});

	test.each([
		['every row', LOW_BY_WOOFER.map(([, hz]) => hz)],
		['the fallbacks', [LOW_BIGGEST, LOW_UNKNOWN, SAFE_BASS_LOW]]
	])('%s: inside LOW_MIN…LOW_MAX', (_what, notes) => {
		expect(notes.every((hz) => hz >= LOW_MIN && hz <= LOW_MAX)).toBe(true);
	});
});

describe('safe limits', () => {
	test('small, medium and big woofers get more bass in that order', () => {
		const bass: number[] = [SAFE.bassSmall, SAFE.bassMedium, SAFE.bassBig];
		expect(bass).toEqual([...new Set(bass)].sort((a, b) => a - b));
	});

	test('a small woofer is smaller than a big one', () => {
		expect(SMALL_WOOFER).toBeLessThan(BIG_WOOFER);
	});
});

describe('lookup models', () => {
	test('unique ids, the default among them', () => {
		const ids = MODELS.map((m) => m.id);
		expect([new Set(ids).size, ids.includes(DEFAULT_MODEL)]).toEqual([ids.length, true]);
	});
});
