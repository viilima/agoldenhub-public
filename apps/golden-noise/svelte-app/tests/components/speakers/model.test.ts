import { describe, expect, test } from 'vitest';
import { DEFAULTS } from '#lib/components/sound/presets.js';
import { heard, held, limitsOf, outside, sustainedWatts } from '#lib/components/speakers/model.js';
import { LIMITED_KEYS } from '#lib/components/speakers/presets.js';
import { parseSpeaker, type Speaker } from '#lib/components/speakers/saved.js';

const speaker = (fields: Record<string, unknown>): Speaker => {
	const sp = parseSpeaker({ id: 's', name: 'Test', ...fields });
	if (!sp) throw new Error('no speaker');
	return sp;
};
const allHeld = Object.fromEntries(LIMITED_KEYS.map((k) => [k, true])) as Record<
	(typeof LIMITED_KEYS)[number],
	boolean
>;

describe('limits', () => {
	test('a stated lowest note is used, kept between 20 and 200 Hz', () => {
		expect(limitsOf(speaker({ low_hz: 55 }))).toMatchObject({ low: 55, lowFrom: { kind: 'spec' } });
		expect(limitsOf(speaker({ low_hz: 5 })).low).toBe(20);
		expect(limitsOf(speaker({ low_hz: 400 })).low).toBe(200);
	});

	test('without one, the woofer size gives it', () => {
		expect(limitsOf(speaker({ woofer_in: 2.5 })).low).toBe(110);
		expect(limitsOf(speaker({ woofer_in: 4 }))).toMatchObject({
			low: 70,
			lowFrom: { kind: 'woofer', inches: 4 }
		});
		expect(limitsOf(speaker({ woofer_in: 12 })).low).toBe(32);
	});

	test('with neither, a typical small speaker', () => {
		expect(limitsOf(speaker({}))).toMatchObject({ low: 60, lowFrom: { kind: 'typical' } });
	});

	test('the bass boost allowed follows the woofer', () => {
		expect(limitsOf(speaker({ woofer_in: 4 })).bass).toBe(3);
		expect(limitsOf(speaker({ woofer_in: 5 })).bass).toBe(6);
		expect(limitsOf(speaker({ woofer_in: 8 })).bass).toBe(9);
		// no size: small when its lowest note is 65 Hz or more
		expect(limitsOf(speaker({ low_hz: 70 })).bass).toBe(3);
		expect(limitsOf(speaker({ low_hz: 40 })).bass).toBe(6);
	});

	test('a high note under 19.5 kHz is reported', () => {
		expect(limitsOf(speaker({ high_hz: 18000.4 })).high).toBe(18000);
		expect(limitsOf(speaker({ high_hz: 20000 })).high).toBeNull();
	});
});

describe('keeping inside', () => {
	const limits = limitsOf(speaker({ woofer_in: 4 }));

	test('lists what is outside with where it should go', () => {
		const p = {
			...DEFAULTS,
			low: 20,
			steep: 0 as const,
			tilt: 0,
			bass: 6,
			treble: 9,
			warmth: 80,
			level: 100
		};
		expect(outside(p, limits)).toEqual({
			low: 70,
			steep: 1,
			tilt: -3,
			bass: 3,
			treble: 6,
			warmth: 50,
			level: 90
		});
		expect(outside({ ...DEFAULTS, low: 80, tilt: -6, level: 80 }, limits)).toEqual({});
	});

	test('held settings are brought back; free ones are left', () => {
		const p = { ...DEFAULTS, low: 20, tilt: 0 };
		expect(held(p, limits, { ...allHeld, tilt: false })).toMatchObject({ low: 70, tilt: 0 });
		expect(
			held(p, limits, Object.fromEntries(LIMITED_KEYS.map((k) => [k, false])) as typeof allHeld)
		).toBeNull();
	});

	test('a raised low cut takes the high cut up with it', () => {
		expect(held({ ...DEFAULTS, low: 20, high: 200 }, limits, allHeld)?.high).toBe(560);
	});
});

test('Keep the bass safe cuts below 40 Hz only without speakers in use, and only when on', () => {
	const p = { ...DEFAULTS, low: 20 };
	expect(heard(p, true, false).low).toBe(40);
	expect(heard(p, true, true).low).toBe(20);
	expect(heard(p, false, false).low).toBe(20);
	expect(heard({ ...p, low: 80 }, true, false).low).toBe(80);
});

test('steady noise: a quarter of each speaker’s rating', () => {
	expect(sustainedWatts(speaker({ rms_w: 40 }))).toBe(5);
	expect(sustainedWatts(speaker({ rms_w: 40, rms_each: 30 }))).toBe(8);
	expect(sustainedWatts(speaker({ rms_w: 2 }))).toBe(1);
	expect(sustainedWatts(speaker({}))).toBeNull();
});
