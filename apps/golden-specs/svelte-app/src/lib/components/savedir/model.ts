// The save folder's logic: reading the host's answers (docs/host-bridge.md: saveDirGet, saveDirPick, saveDirReset).
// Pure: an answer comes in, a checked value (or null when it isn't one) goes out.
import { asBoolean, asNumber, asString, isRecord } from '@agoldenhub/types';

/** where reports are saved, and whether the user picked it */
export interface Folder {
	readonly dir: string;
	readonly custom: boolean;
}

/** what a change did: the picker was closed, or the folder changed, `moved` saved files went along and `failed` couldn't */
export type Change =
	| { readonly kind: 'cancelled' }
	| {
			readonly kind: 'changed';
			readonly folder: Folder;
			readonly moved: number;
			readonly failed: number;
	  };

/** `{ dir, custom }`; null when it names no folder */
export function readFolder(answer: unknown): Folder | null {
	if (!isRecord(answer)) return null;
	const dir = asString(answer.dir);
	return dir ? { dir, custom: asBoolean(answer.custom) } : null;
}

/** `{ dir, custom, moved, failed? }` or `{ cancelled: true }`; null when it is neither */
export function readChange(answer: unknown): Change | null {
	if (isRecord(answer) && answer.cancelled === true) return { kind: 'cancelled' };
	const folder = readFolder(answer);
	if (!folder || !isRecord(answer)) return null;
	const count = (v: unknown): number => {
		const n = asNumber(v);
		return Number.isInteger(n) && n > 0 ? n : 0;
	};
	return { kind: 'changed', folder, moved: count(answer.moved), failed: count(answer.failed) };
}
