// What time's up keeps on this device, under the keys the earlier aGoldenTimer used, and how a stored value is read
// back: whatever is stored, a valid value or the default comes out.
//
//   ff.flash       JSON boolean: flash the whole screen
//   ff.avol        JSON number (5–100): alarm volume in percent
//   ff.awake       JSON boolean: keep the screen awake while a timer runs
//   ff.asound      raw string (a data: URL): the alarm sound that rings next; none = the built-in beeps
//   ff.asoundName  raw string: its file name
//   ff.asorder     JSON "order" | "random": which of several sounds rings after this one
//   ff.asnext      JSON string: the id of the sound that rings next
//   IndexedDB "ff-asounds", store "s", key "list": every alarm sound, [{ id, name, data }]
import { asString, isRecord } from '@agoldenhub/types';
import { VOLUME_DEFAULT, VOLUME_MAX, VOLUME_MIN } from './sounds.js';

export const FLASH_KEY = 'ff.flash';
export const VOLUME_KEY = 'ff.avol';
export const AWAKE_KEY = 'ff.awake';
export const SOUND_KEY = 'ff.asound';
export const SOUND_NAME_KEY = 'ff.asoundName';
export const ORDER_KEY = 'ff.asorder';
export const NEXT_KEY = 'ff.asnext';

export const parseFlash = (saved: unknown): boolean => saved === true;
export const parseAwake = (saved: unknown): boolean => saved === true;

/** percent, 5–100; the earlier app also took a number written as text */
export function parseVolume(saved: unknown): number {
	const value =
		typeof saved === 'number'
			? saved
			: typeof saved === 'string' && saved.trim() !== ''
				? Number(saved)
				: NaN;
	if (!Number.isFinite(value)) return VOLUME_DEFAULT;
	return Math.max(VOLUME_MIN, Math.min(VOLUME_MAX, value));
}

export type SoundOrder = 'order' | 'random';
export const parseOrder = (saved: unknown): SoundOrder => (saved === 'random' ? 'random' : 'order');
export const parseNext = (saved: unknown): string => asString(saved);

export interface AlarmSound {
	readonly id: string;
	readonly name: string;
	/** a data: URL */
	readonly data: string;
}

/** a stored sound file: only a data: URL is played (anything else could make the page fetch from elsewhere) */
export const isSoundData = (value: string): boolean => value.startsWith('data:');

/** the sound list as IndexedDB holds it; entries without an id or a sound (a data: URL) are dropped */
export function parseSoundList(saved: unknown): AlarmSound[] {
	if (!Array.isArray(saved)) return [];
	const sounds: AlarmSound[] = [];
	for (const item of saved) {
		if (!isRecord(item)) continue;
		const id = asString(item['id']);
		const data = asString(item['data']);
		if (id && isSoundData(data)) sounds.push({ id, name: asString(item['name']), data });
	}
	return sounds;
}
