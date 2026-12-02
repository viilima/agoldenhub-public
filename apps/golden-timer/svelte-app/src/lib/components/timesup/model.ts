// Time's up logic: pure functions, everything they need comes in as arguments.
import type { AlarmSound, SoundOrder } from './saved.js';

/** volume in percent → a gain, 0–1 */
export const volumeLevel = (percent: number): number => percent / 100;

/** the sound that rings next: the saved one while it is still in the list, else the first (or none) */
export function fixNext(ids: readonly string[], saved: string): string {
	return ids.includes(saved) ? saved : (ids[0] ?? '');
}

/**
 * After an alarm, the sound that rings the next time: the one after it, or (in random order) any other one.
 * One sound or none: it stays.
 */
export function followingSound(
	ids: readonly string[],
	current: string,
	order: SoundOrder,
	random: () => number
): string {
	if (ids.length < 2) return current;
	const at = Math.max(0, ids.indexOf(current));
	let next = (at + 1) % ids.length;
	if (order === 'random') {
		next = Math.floor(random() * (ids.length - 1));
		if (next >= at) next++;
	}
	return ids[next] ?? current;
}

/** the list with one entry moved one place earlier (-1) or later (+1); unchanged at either end */
export function moveSound(
	list: readonly AlarmSound[],
	id: string,
	by: -1 | 1
): readonly AlarmSound[] {
	const from = list.findIndex((sound) => sound.id === id);
	const to = from + by;
	const moving = list[from];
	if (from < 0 || to < 0 || to >= list.length || moving === undefined) return list;
	const moved = list.filter((sound) => sound.id !== id);
	moved.splice(to, 0, moving);
	return moved;
}

/**
 * The list as first loaded: before several sounds, the earlier app kept one picked sound in `ff.asound` only. That one
 * becomes the list.
 */
export function withLegacySound(
	list: readonly AlarmSound[],
	legacy: { data: string | null; name: string | null },
	newId: string,
	fallbackName: string
): readonly AlarmSound[] {
	if (list.length || !legacy.data) return list;
	return [{ id: newId, name: legacy.name || fallbackName, data: legacy.data }];
}

/** a new sound's id, as the earlier app made them */
export const soundId = (now: number, random: () => number): string =>
	now.toString(36) + random().toString(36).slice(2, 7);
