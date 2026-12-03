// What the log page keeps on this device, in the keys and shapes the earlier aGoldenTimer wrote (all JSON), and the
// parsers that turn a stored value (unknown) into a valid one. Never throws. The entries and categories themselves
// belong to `timerLog` and `categories` (#lib/state).
//
//   ff.fcats      string[]: the category ids shown; empty is all
//   ff.collapsed  { [dayKey]: true }: day groups folded away
//   ff.daynames   { [dayKey]: name }: names given to days
//   ff.histRange  "7" | "30": the bar chart's days
//   ff.pieRange   "day" | "week" | "life": the pie chart's period
import { type Saved, savedPick, savedRecord } from '@agoldenhub/page';
import * as v from 'valibot';
import { type HistRange, PIE_RANGES, type PieRange } from './presets.js';

export const FCATS_KEY = 'ff.fcats';
export const COLLAPSED_KEY = 'ff.collapsed';
export const DAY_NAMES_KEY = 'ff.daynames';
export const HIST_RANGE_KEY = 'ff.histRange';
export const PIE_RANGE_KEY = 'ff.pieRange';

/** the category filter: ids, each once */
const FilterCatsSchema: Saved<string[]> = v.fallback(
	v.pipe(
		v.array(v.unknown()),
		v.transform((items) => [
			...new Set(items.filter((item): item is string => typeof item === 'string'))
		])
	),
	() => []
);
export const parseFilterCats = (value: unknown): string[] => v.parse(FilterCatsSchema, value);

/** a stored `{ [dayKey]: … }`: the entries `keep` turns into a value ({} when not an object) */
const byDay = <T>(keep: (value: unknown) => T | undefined): Saved<Record<string, T>> =>
	v.fallback(
		v.pipe(
			savedRecord,
			v.transform((stored) => {
				const out: Record<string, T> = {};
				for (const [key, value] of Object.entries(stored)) {
					const kept = keep(value);
					if (kept !== undefined) out[key] = kept;
				}
				return out;
			})
		),
		() => ({})
	);

/** the folded days: only keys saved `true` */
const CollapsedSchema = byDay((on) => (on === true ? (true as const) : undefined));
export const parseCollapsed = (value: unknown): Record<string, true> =>
	v.parse(CollapsedSchema, value);

/** the days' names: only non-empty text */
const DayNamesSchema = byDay((name) =>
	typeof name === 'string' && name.trim() ? name.trim() : undefined
);
export const parseDayNames = (value: unknown): Record<string, string> =>
	v.parse(DayNamesSchema, value);

/** "30" (or 30, as text or number) is 30 days; anything else 7 */
export const parseHistRange = (value: unknown): HistRange =>
	value === '30' || value === 30 ? '30' : '7';

const PieRangeSchema = savedPick(PIE_RANGES, 'day');
export const parsePieRange = (value: unknown): PieRange => v.parse(PieRangeSchema, value);
