// The alarms' built-in values. Data only.

/** where the alarms are kept (the earlier app's key) */
export const ALARMS_KEY = 'ff.alarms';
/** at most this many alarms */
export const MAX_ALARMS = 30;
/** the longest name one can type */
export const NAME_MAX = 60;
/** the time the form starts with */
export const DEFAULT_TIME = '07:30';
/** the day buttons, Monday first (0 is Sunday, as `Date.getDay` counts) */
export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
export const WEEKDAYS: readonly number[] = [1, 2, 3, 4, 5];
export const WEEKENDS: readonly number[] = [0, 6];
/** how many days ahead the next ring is looked for: a week and a day, so every weekday comes round */
export const LOOK_DAYS = 8;
/** the next ring is looked for this long after the last one */
export const AFTER_LAST_MS = 1000;
/** a repeating alarm's next rings the host is given, so it rings while the app stays closed for days */
export const HOST_RINGS = 4;
/** Delete asks again: the second tap within this long deletes */
export const CONFIRM_MS = 3000;
