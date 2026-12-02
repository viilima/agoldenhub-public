import { describe, expect, test } from 'vitest';
import {
	ALL_SLIDERS,
	COLORS,
	DEFAULTS,
	GRAINS,
	GREY,
	HIGH_OFF,
	LOW_OFF,
	RANDOM_KEYS,
	SLIDERS,
	STEEPS
} from '#lib/components/sound/presets.js';

// the rules the sound's data must keep: every slider's default sits on it, and the names are each used once

describe('sliders', () => {
	test.each(ALL_SLIDERS.map((s) => [s.key, s] as const))('%s: min below max', (_key, s) => {
		expect(s.min).toBeLessThan(s.max);
	});

	test.each(ALL_SLIDERS.map((s) => [s.key, s] as const))(
		'%s: the default is inside the range',
		(key, s) => {
			expect(DEFAULTS[key]).toBeGreaterThanOrEqual(s.min);
			expect(DEFAULTS[key]).toBeLessThanOrEqual(s.max);
		}
	);

	test.each(ALL_SLIDERS.map((s) => [s.key, s] as const))(
		'%s: a log slider has a positive min, a straight one a step',
		(_key, s) => {
			expect(s.log ? s.min > 0 : s.step > 0).toBe(true);
		}
	);

	test('each setting has one slider', () => {
		const keys = ALL_SLIDERS.map((s) => s.key);
		expect(new Set(keys).size).toBe(keys.length);
	});

	test('the low and high cut sliders reach their "off" values', () => {
		const low = SLIDERS.shape.find((s) => s.key === 'low');
		const high = SLIDERS.shape.find((s) => s.key === 'high');
		expect([(low?.min ?? Infinity) < LOW_OFF, (high?.max ?? 0) >= HIGH_OFF]).toEqual([true, true]);
	});
});

describe('choices', () => {
	test('the default grain and steepness are among the choices', () => {
		expect([GRAINS.includes(DEFAULTS.grain), STEEPS.includes(DEFAULTS.steep)]).toEqual([
			true,
			true
		]);
	});

	test('colours: unique ids, tilts darkest first', () => {
		const tilts = COLORS.flatMap((c) => (c.tilt === null ? [] : [c.tilt]));
		expect([new Set(COLORS.map((c) => c.id)).size, tilts]).toEqual([
			COLORS.length,
			[...tilts].sort((a, b) => a - b)
		]);
	});

	test('the colour sliders can reach every named tilt', () => {
		const tilt = SLIDERS.sound[0];
		const tilts = [...COLORS.flatMap((c) => (c.tilt === null ? [] : [c.tilt])), GREY.tilt];
		expect(tilts.every((t) => t >= tilt.min && t <= tilt.max)).toBe(true);
	});

	test('Randomize never changes the loudness in the file', () => {
		expect(RANDOM_KEYS).not.toContain('level');
	});
});
