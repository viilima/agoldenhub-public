// What the log page keeps on this device, in the keys and shapes the earlier aGoldenTimer wrote (all JSON), and the
// parsers that turn a stored value (unknown) into a valid one. Never throws. The entries and categories themselves
// belong to `timerLog` and `categories` (#lib/state).
//
//   ff.fcats      string[]: the category ids shown; empty is all
//   ff.collapsed  { [dayKey]: true }: day groups folded away
//   ff.daynames   { [dayKey]: name }: names given to days
//   ff.histRange  "7" | "30": the bar chart's days
//   ff.pieRange   "day" | "week" | "life": the pie chart's period
import { asStrings, isRecord } from '@agoldenhub/types';
import { type HistRange, PIE_RANGES, type PieRange } from './presets.js';

export const FCATS_KEY = 'ff.fcats';
export const COLLAPSED_KEY = 'ff.collapsed';
export const DAY_NAMES_KEY = 'ff.daynames';
export const HIST_RANGE_KEY = 'ff.histRange';
export const PIE_RANGE_KEY = 'ff.pieRange';

/** the category filter: ids, each once */
export const parseFilterCats = (value: unknown): string[] => [...new Set(asStrings(value))];

/** the folded days: only keys saved `true` */
export function parseCollapsed(value: unknown): Record<string, true> {
	if (!isRecord(value)) return {};
	const out: Record<string, true> = {};
	for (const [key, on] of Object.entries(value)) if (on === true) out[key] = true;
	return out;
}

/** the days' names: only non-empty text */
export function parseDayNames(value: unknown): Record<string, string> {
	if (!isRecord(value)) return {};
	const out: Record<string, string> = {};
	for (const [key, name] of Object.entries(value))
		if (typeof name === 'string' && name.trim()) out[key] = name.trim();
	return out;
}

/** "30" (or 30, as text or number) is 30 days; anything else 7 */
export const parseHistRange = (value: unknown): HistRange =>
	value === '30' || value === 30 ? '30' : '7';

export const parsePieRange = (value: unknown): PieRange =>
	PIE_RANGES.find((r) => r === value) ?? 'day';
