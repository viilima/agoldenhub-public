// The custom timers' built-in values. Data only.

/** the kinds of the New timer card, in the order they show (saved in ff.tform as `kind`) */
export const KINDS = ['b5', 'b15', 'lunch', 'random', 'custom'] as const;
export type Kind = (typeof KINDS)[number];
export const DEFAULT_KIND: Kind = 'b5';

export interface FixedKind {
	readonly id: Kind;
	/** the timer's name (saved data: the log keeps it as the earlier app wrote it) */
	readonly label: string;
	/** ms */
	readonly dur: number;
	readonly cat: string;
}

/** the three set lengths: a little under the break, so it rings before the break is over */
export const FIXED_KINDS = [
	{ id: 'b5', label: '5m break', dur: 270_000, cat: 'break' },
	{ id: 'b15', label: '15m break', dur: 870_000, cat: 'break' },
	{ id: 'lunch', label: '30m lunch', dur: 1_770_000, cat: 'lunch' }
] as const satisfies readonly FixedKind[];

/** names given when nothing else names a timer (saved data, kept in the earlier app's words) */
export const CUSTOM_LABEL = 'Custom';
export const RANDOM_LABEL = 'Random timer';
/** the category every timer falls back to */
export const CUSTOM_CATEGORY = 'custom';

/** the quick length buttons, in seconds: 30 s, 1, 5, 10, 15, 30 min, 1 h, 2 h */
export const QUICK_LENGTHS = [30, 60, 300, 600, 900, 1800, 3600, 7200] as const;

/** the form before anyone changes it */
export const DEFAULT_FORM = { tH: '0', tM: '5', tS: '0', cat: '', kind: DEFAULT_KIND } as const;

/** at most this many custom timers at once (alarms not counted) */
export const MAX_RUNNING = 20;
/** at most this many presets */
export const MAX_PRESETS = 24;
/** an alarm's countdown more than this past its time when the page sees it (app closed, phone off) is missed, not rung */
export const ALARM_LATE_MS = 15 * 60_000;
/** "+1 min" */
export const ADD_MS = 60_000;
/** a custom timer is at least this long (ms) */
export const SHORTEST_MS = 1000;
/** the longest name and note one can type */
export const LABEL_MAX = 60;
export const NOTE_MAX = 2000;
