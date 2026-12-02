import { describe, expect, test } from 'vitest';
import { DEFAULTS } from '#lib/components/sound/presets.js';
import { biquad, filterChain, shelf1 } from '#lib/engine/filters.js';

const SR = 8000;

describe('filters', () => {
	test('a 0 dB shelf passes everything unchanged', () => {
		const [b0, b1, b2, a1, a2] = shelf1(1000, 0, SR);
		expect(b0).toBeCloseTo(1);
		expect(b1).toBeCloseTo(a1);
		expect(b2).toBe(0);
		expect(a2).toBe(0);
	});

	test('a low-pass passes DC at unity gain', () => {
		const [b0, b1, b2, a1, a2] = biquad('lp', 1000, SR, Math.SQRT1_2);
		expect((b0 + b1 + b2) / (1 + a1 + a2)).toBeCloseTo(1);
	});

	test('a high-pass blocks DC', () => {
		const [b0, b1, b2] = biquad('hp', 100, SR, Math.SQRT1_2);
		expect(b0 + b1 + b2).toBeCloseTo(0);
	});

	test('the chain has one shelf per octave for a colour, and the cuts once per steepness step', () => {
		expect(filterChain({ ...DEFAULTS, tilt: 0, low: 10, high: 20000 }, SR)).toHaveLength(0);
		expect(filterChain({ ...DEFAULTS, tilt: -6, low: 10, high: 20000 }, SR)).toHaveLength(10);
		expect(filterChain({ ...DEFAULTS, tilt: 0, low: 40, high: 9000, steep: 2 }, SR)).toHaveLength(
			6
		);
		expect(
			filterChain({ ...DEFAULTS, tilt: 0, low: 10, bass: 3, mid: 2, treble: -2 }, SR)
		).toHaveLength(3);
	});
});
