import { describe, expect, test } from 'vitest';
import {
	applyFree,
	colorChange,
	colorOf,
	fromPosition,
	isGrey,
	nudge,
	randomize,
	resetValues,
	soundName,
	toPosition
} from '#lib/components/sound/model.js';
import {
	ALL_SLIDERS,
	DEFAULTS,
	GREY,
	RANDOM_KEYS,
	type SliderDef
} from '#lib/components/sound/presets.js';
import { xorshift } from '#lib/engine/render.js';

const slider = (key: string): SliderDef => {
	const found = ALL_SLIDERS.find((s) => s.key === key);
	if (!found) throw new Error(key);
	return found;
};

describe('names', () => {
	test('the default is brown', () => {
		expect(colorOf(DEFAULTS)).toBe('brown');
		expect(soundName(DEFAULTS)).toBe('brown');
	});

	test('a tilt between the named colours has no colour and is custom', () => {
		expect(colorOf({ ...DEFAULTS, tilt: -4.5 })).toBeNull();
		expect(soundName({ ...DEFAULTS, tilt: -4.5 })).toBe('custom');
	});

	test('any other change makes a named colour custom', () => {
		expect(soundName({ ...DEFAULTS, tilt: 0, low: 40 })).toBe('custom');
		expect(soundName({ ...DEFAULTS, tilt: 0 })).toBe('white');
	});

	test('Grey is pink with its own shaping, and stays Grey with that shaping', () => {
		const grey = { ...DEFAULTS, ...GREY };
		expect(isGrey(grey)).toBe(true);
		expect(colorOf(grey)).toBe('grey');
		expect(soundName(grey)).toBe('grey');
		expect(soundName({ ...grey, space: 10 })).toBe('custom');
	});
});

describe('colour buttons', () => {
	test('Grey sets its whole shaping', () => {
		expect(colorChange(DEFAULTS, 'grey')).toEqual(GREY);
	});

	test('a colour only moves the tilt', () => {
		expect(colorChange({ ...DEFAULTS, bass: 3 }, 'white')).toEqual({ tilt: 0 });
	});

	test('leaving Grey takes its bass, middle and treble off', () => {
		expect(colorChange({ ...DEFAULTS, ...GREY }, 'violet')).toEqual({
			tilt: 6,
			bass: 0,
			mid: 0,
			treble: 0
		});
	});
});

describe('applyFree', () => {
	test('locked settings keep their value', () => {
		const out = applyFree(DEFAULTS, { tilt: 0, bass: 5 }, { bass: true });
		expect(out.tilt).toBe(0);
		expect(out.bass).toBe(0);
	});

	test('a locked colour keeps Grey’s shaping too', () => {
		const grey = { ...DEFAULTS, ...GREY };
		const out = applyFree(grey, { tilt: 0, bass: 0, mid: 1, space: 20 }, { tilt: true });
		expect(isGrey(out)).toBe(true);
		expect(out.space).toBe(20);
	});

	test('the fix (speakers’ safe range) is applied after, except to locked settings', () => {
		const fix = () => ({ low: 60, tilt: -3 });
		const out = applyFree(DEFAULTS, { tilt: 3 }, { low: true }, fix);
		expect(out.tilt).toBe(-3);
		expect(out.low).toBe(DEFAULTS.low);
	});

	test('the high cut stays well above the low cut', () => {
		expect(applyFree(DEFAULTS, { low: 500, high: 1000 }, {}).high).toBe(4000);
		// high locked: the low cut comes down instead
		expect(applyFree({ ...DEFAULTS, high: 1000 }, { low: 500 }, { high: true }).low).toBe(125);
	});

	test('the input is not changed', () => {
		const p = { ...DEFAULTS };
		applyFree(p, { tilt: 0 }, {});
		expect(p).toEqual(DEFAULTS);
	});
});

test('Reset gives back every randomizable default, not the loudness', () => {
	const reset = resetValues();
	expect(Object.keys(reset).sort()).toEqual([...RANDOM_KEYS].sort());
	expect(reset.level).toBeUndefined();
	expect(reset.tilt).toBe(DEFAULTS.tilt);
});

describe('slider positions', () => {
	test('a straight slider’s position is its value', () => {
		expect(toPosition(slider('bass'), 3)).toBe(3);
		expect(fromPosition(slider('bass'), 3)).toBe(3);
	});

	test('a log slider goes 0…1000 from its lowest to its highest value', () => {
		const low = slider('low');
		expect(toPosition(low, 10)).toBe(0);
		expect(toPosition(low, 2000)).toBe(1000);
		expect(fromPosition(low, 0)).toBe(10);
		expect(fromPosition(low, 1000)).toBe(2000);
		expect(fromPosition(low, toPosition(low, 120))).toBeCloseTo(120, -1);
	});
});

describe('randomize', () => {
	test('gives every randomizable setting inside its slider', () => {
		for (let seed = 1; seed < 40; seed++) {
			const next = randomize(xorshift(seed));
			expect(Object.keys(next).sort()).toEqual([...RANDOM_KEYS].sort());
			for (const def of ALL_SLIDERS) {
				const value = next[def.key];
				if (value === undefined) continue;
				expect(value).toBeGreaterThanOrEqual(def.min);
				expect(value).toBeLessThanOrEqual(def.max);
			}
		}
	});

	test('is the same for the same random numbers', () => {
		expect(randomize(xorshift(7))).toEqual(randomize(xorshift(7)));
	});
});

describe('nudge', () => {
	test('moves something, by a small step, and never the loudness', () => {
		for (let seed = 1; seed < 40; seed++) {
			const next = nudge(DEFAULTS, {}, xorshift(seed));
			expect(next).not.toBeNull();
			expect(Object.keys(next ?? {}).length).toBeGreaterThan(0);
			expect(next?.level).toBeUndefined();
			if (next?.bass !== undefined) expect(Math.abs(next.bass)).toBeLessThanOrEqual(36 * 0.1);
		}
	});

	test('leaves locked settings alone', () => {
		const locks = Object.fromEntries(
			RANDOM_KEYS.filter((k) => k !== 'width').map((k) => [k, true])
		);
		for (let seed = 1; seed < 20; seed++)
			expect(Object.keys(nudge(DEFAULTS, locks, xorshift(seed)) ?? {})).toEqual(['width']);
	});

	test('with everything locked there is nothing to nudge', () => {
		const locks = Object.fromEntries(RANDOM_KEYS.map((k) => [k, true]));
		expect(nudge(DEFAULTS, locks, xorshift(3))).toBeNull();
	});

	test('when chance moves nothing, the first free slider steps towards its middle', () => {
		// random numbers that skip every slider (> 0.6) and every rare change (≥ 0.1)
		expect(nudge(DEFAULTS, {}, () => 0.99)).toEqual({ tilt: -5 });
	});
});
