// History: limits and timings. Data only.

/** non-favorites kept (favorites are kept for good) */
export const KEEP = 50;
/** a sound is kept once it has stayed unchanged this long */
export const SETTLE_MS = 2500;
/** the "5 min ago" labels are redrawn this often */
export const REDRAW_MS = 60_000;
export const NAME_MAX = 60;
export const VIEWS = ['all', 'fav'] as const;
export type HistoryView = (typeof VIEWS)[number];
