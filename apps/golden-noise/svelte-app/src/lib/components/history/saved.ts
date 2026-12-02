// History as stored in `agn.s` (`hist`, `histView`), checked entry by entry.
import { asBoolean, asNumber, asString, isRecord } from '@agoldenhub/types';
import { parseParamsPartial } from '#lib/components/sound/saved.js';
import type { SoundParams } from '#lib/components/sound/presets.js';
import { type HistoryView, NAME_MAX, VIEWS } from './presets.js';

export interface HistoryEntry {
	readonly id: string;
	/** the settings Randomize can change (not the loudness) */
	readonly p: Partial<SoundParams>;
	readonly fav: boolean;
	/** when it was last chosen, ms */
	readonly t: number;
	readonly name: string;
}

function parseEntry(raw: unknown): HistoryEntry | null {
	if (!isRecord(raw)) return null;
	const id = asString(raw.id);
	if (!id) return null;
	return {
		id,
		p: parseParamsPartial(raw.p),
		fav: asBoolean(raw.fav),
		t: asNumber(raw.t),
		name: asString(raw.name).slice(0, NAME_MAX)
	};
}

export function parseHistory(raw: unknown): HistoryEntry[] {
	if (!Array.isArray(raw)) return [];
	return raw.map(parseEntry).filter((entry): entry is HistoryEntry => entry !== null);
}

export const parseView = (raw: unknown): HistoryView => VIEWS.find((view) => view === raw) ?? 'all';
