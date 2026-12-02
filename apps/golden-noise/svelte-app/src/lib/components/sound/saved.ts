// The sound's settings as stored (inside `agn.s`, field `p`), read back from what any version wrote.
import { asNumber, isRecord } from '@agoldenhub/types';
import {
	ALL_SLIDERS,
	DEFAULTS,
	FIRST_VERSION_TILTS,
	GRAINS,
	type Grain,
	type NumberKey,
	type SoundParams,
	STEEPS,
	type Steep
} from './presets.js';

const isGrain = (value: unknown): value is Grain => GRAINS.some((grain) => grain === value);
const isSteep = (value: unknown): value is Steep => STEEPS.some((steep) => steep === value);

const clamp = (value: number, min: number, max: number): number =>
	Math.min(max, Math.max(min, value));

/** The settings found in `raw`, each checked and kept inside its slider; the rest stay out. */
export function parseParamsPartial(raw: unknown): Partial<SoundParams> {
	if (!isRecord(raw)) return {};
	const found: Partial<SoundParams> = {};
	for (const { key, min, max } of ALL_SLIDERS) {
		const value = asNumber(raw[key], Number.NaN);
		if (!Number.isNaN(value)) found[key satisfies NumberKey] = clamp(value, min, max);
	}
	if (isGrain(raw.grain)) found.grain = raw.grain;
	if (isSteep(raw.steep)) found.steep = raw.steep;
	return found;
}

/** Every setting: what `raw` has, the default for the rest. */
export const parseParams = (raw: unknown): SoundParams => ({
	...DEFAULTS,
	...parseParamsPartial(raw)
});

/**
 * The settings in a stored `agn.s`: its `p`, or, from the first version (three colours and a Tone slider, no `p`),
 * what `color` and `tone` meant.
 */
export function paramsFromStored(stored: Record<string, unknown>): SoundParams {
	if (isRecord(stored.p)) return parseParams(stored.p);
	const color = Math.trunc(asNumber(stored.color, 0));
	const params: SoundParams = { ...DEFAULTS, tilt: FIRST_VERSION_TILTS[color] ?? DEFAULTS.tilt };
	const tone = asNumber(stored.tone, Number.NaN);
	if (!Number.isNaN(tone) && tone < 100)
		params.high = Math.round(80 * Math.pow(20000 / 80, tone / 100));
	// a low Tone gave a high cut under the slider's lowest place: brought onto it
	return parseParams(params);
}
