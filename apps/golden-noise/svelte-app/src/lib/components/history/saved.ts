// History as stored in `agn.s` (`hist`, `histView`), checked entry by entry.
import {
	type Saved,
	savedBoolean,
	savedFrom,
	savedList,
	savedNumber,
	savedPick,
	savedRecord,
	savedText
} from '@agoldenhub/page';
import * as v from 'valibot';
import { parseParamsPartial, type SoundParams } from '#lib/components/sound/data.js';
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

const EntrySchema: Saved<HistoryEntry> = v.pipe(
	savedRecord,
	v.object({
		id: v.pipe(v.string(), v.nonEmpty()),
		p: savedFrom(parseParamsPartial, () => ({})),
		fav: savedBoolean(),
		t: savedNumber(),
		name: v.fallback(
			v.pipe(
				savedText(),
				v.transform((name) => name.slice(0, NAME_MAX))
			),
			''
		)
	})
);

export const parseHistory = (raw: unknown): HistoryEntry[] => v.parse(savedList(EntrySchema), raw);

const ViewSchema = savedPick(VIEWS, 'all');
export const parseView = (raw: unknown): HistoryView => v.parse(ViewSchema, raw);
