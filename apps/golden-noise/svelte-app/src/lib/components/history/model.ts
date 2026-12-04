// History: which sound is which, keeping the list, describing an entry. Pure: the time and randomness come in.
import { newId } from '@agoldenhub/page';
import {
	db,
	DEFAULTS,
	type Grain,
	HIGH_OFF,
	hz,
	LOW_OFF,
	RANDOM_KEYS,
	type SoundParams
} from '#lib/components/sound/data.js';
import { KEEP } from './presets.js';
import type { HistoryEntry } from './saved.js';
import type { HistoryTexts } from './texts.js';

/** what makes two sounds the same: the settings Randomize can change */
export const signature = (p: Partial<SoundParams>): string =>
	JSON.stringify(RANDOM_KEYS.map((key) => p[key]));

const pick = (p: SoundParams): Partial<SoundParams> =>
	Object.fromEntries(RANDOM_KEYS.map((key) => [key, p[key]]));

/**
 * The list with this sound at the top: a sound already there moves up (keeping its name and star), a new one comes
 * in named `name`. Favorites stay; of the rest, the newest KEEP.
 */
export function remember(
	list: readonly HistoryEntry[],
	p: SoundParams,
	name: string,
	now: number,
	random: () => number = Math.random
): HistoryEntry[] {
	const sig = signature(p);
	const old = list.find((entry) => signature(entry.p) === sig);
	const entry: HistoryEntry = {
		id: old?.id ?? newId(now, random),
		p: pick(p),
		fav: old?.fav ?? false,
		t: now,
		name: old?.name || name
	};
	let kept = 0;
	return [entry, ...list.filter((e) => e !== old)].filter((e) => e.fav || ++kept <= KEEP);
}

/** the settings of an entry, with the defaults under them */
export const paramsOf = (entry: HistoryEntry): SoundParams => ({ ...DEFAULTS, ...entry.p });

/** "-6 dB/oct · crackle · low cut 40 Hz · bass +3 dB · lo-fi", in the words given (texts.ts `parts`, and the grains') */
export function describe(
	p: SoundParams,
	words: HistoryTexts['parts'],
	grains: Readonly<Record<Grain, string>>
): string {
	const parts = [`${p.tilt > 0 ? '+' : ''}${p.tilt} dB/oct`];
	if (p.grain !== 'smooth') parts.push(grains[p.grain].toLowerCase());
	if (p.low > LOW_OFF) parts.push(`${words.lowCut} ${hz(p.low)}`);
	if (p.high < HIGH_OFF) parts.push(`${words.highCut} ${hz(p.high)}`);
	if (p.bass) parts.push(`${words.bass} ${db(p.bass)}`);
	if (p.mid) parts.push(`${words.mid} ${db(p.mid)}`);
	if (p.treble) parts.push(`${words.treble} ${db(p.treble)}`);
	if (p.space) parts.push(`${words.space} ${p.space}%`);
	if (p.warmth) parts.push(`${words.warm} ${p.warmth}%`);
	if (p.bits < 16 || p.hold > 1) parts.push(words.lofi);
	return parts.join(' · ');
}

export type Ago =
	| { readonly unit: 'now' }
	| { readonly unit: 'min' | 'h'; readonly n: number }
	| { readonly unit: 'date'; readonly at: number };

/** how long ago, as a unit and a number (the words are the component's) */
export function ago(t: number, now: number): Ago {
	const minutes = (now - t) / 60000;
	if (minutes < 1) return { unit: 'now' };
	if (minutes < 60) return { unit: 'min', n: Math.round(minutes) };
	if (minutes < 1440) return { unit: 'h', n: Math.round(minutes / 60) };
	return { unit: 'date', at: t };
}
