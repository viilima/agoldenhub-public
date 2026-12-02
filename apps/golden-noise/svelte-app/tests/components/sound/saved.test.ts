import { expect, test } from 'vitest';
import { DEFAULTS } from '#lib/components/sound/presets.js';
import { paramsFromStored, parseParams, parseParamsPartial } from '#lib/components/sound/saved.js';

test('settings as this version saves them come back unchanged', () => {
	const p = { ...DEFAULTS, tilt: -3, grain: 'velvet', steep: 2, low: 40 } as const;
	expect(parseParams(p)).toEqual(p);
});

test('missing settings take their default', () => {
	expect(parseParams({ tilt: 0 })).toEqual({ ...DEFAULTS, tilt: 0 });
});

test('nothing, a string or an array give the defaults', () => {
	for (const raw of [null, undefined, 'brown', [1, 2], 42])
		expect(parseParams(raw)).toEqual(DEFAULTS);
});

test('wrong types are dropped, numbers outside a slider are brought onto it', () => {
	expect(parseParamsPartial({ tilt: 'loud', grain: 'gravel', steep: 5, bass: Number.NaN })).toEqual(
		{}
	);
	expect(parseParamsPartial({ width: 300, low: 1 })).toEqual({ width: 100, low: 10 });
});

test('a stored p is read', () => {
	expect(paramsFromStored({ p: { tilt: 3 } }).tilt).toBe(3);
});

test('the first version (no p, three colours and Tone) is read as what it meant', () => {
	expect(paramsFromStored({ color: 1 })).toEqual({ ...DEFAULTS, tilt: -3 });
	expect(paramsFromStored({ color: 2, tone: 50 })).toEqual({
		...DEFAULTS,
		tilt: 0,
		high: Math.round(80 * Math.pow(250, 0.5))
	});
	// Tone at 100 was "no cut"
	expect(paramsFromStored({ color: 0, tone: 100 }).high).toBe(DEFAULTS.high);
	// a low Tone gave a cut under the slider: it is brought onto it
	expect(paramsFromStored({ tone: 0 }).high).toBe(150);
});

test('nothing stored gives brown, the default', () => {
	expect(paramsFromStored({})).toEqual(DEFAULTS);
	expect(paramsFromStored({ color: 9 })).toEqual(DEFAULTS);
});
