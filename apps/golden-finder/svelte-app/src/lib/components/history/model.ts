// The history's rules: pure functions over the list.
import { HISTORY_MAX, type HistoryEntry } from './saved.js';

/** the list with `entry` first, the oldest dropped past HISTORY_MAX */
export const added = (list: readonly HistoryEntry[], entry: HistoryEntry): HistoryEntry[] =>
	[entry, ...list.filter((e) => e.at !== entry.at)].slice(0, HISTORY_MAX);

/** the list without the search that ended at `at` */
export const removed = (list: readonly HistoryEntry[], at: number): HistoryEntry[] =>
	list.filter((e) => e.at !== at);
