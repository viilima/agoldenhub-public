// The random timer's built-in values. Data only.

export interface QuickRange {
	/** seconds */
	readonly from: number;
	readonly to: number;
}

/** the quick range buttons: 5–20 s, 30 s–3 min, 1–10 min, 10–30 min */
export const QUICK_RANGES = [
	{ from: 5, to: 20 },
	{ from: 30, to: 180 },
	{ from: 60, to: 600 },
	{ from: 600, to: 1800 }
] as const satisfies readonly QuickRange[];

/** Shortest and Longest before anyone changes them: 1 min 30 s and 4 min 30 s */
export const DEFAULT_RANGE = { minM: 1, minS: 30, maxM: 4, maxS: 30 } as const;

/** a range is never shorter than this, in seconds */
export const SHORTEST_SECONDS = 1;
/** with auto-repeat, the next round starts this long after one rings */
export const REPEAT_AFTER_MS = 3000;
/** "+1 min" on the timer's card */
export const ADD_MS = 60_000;
/** how long the panel glows after you won your call */
export const CALLED_MS = 1400;
/** the Start button gets the focus once the panel has scrolled into view */
export const FOCUS_AFTER_MS = 500;

/** its entries in the timer log: the name and category the earlier app saved them under (saved data, not words) */
export const LOG_LABEL = 'Random timer';
export const LOG_CATEGORY = 'random';
