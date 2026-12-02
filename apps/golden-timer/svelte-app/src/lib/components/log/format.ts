// The log's times and lengths as text, as the earlier app showed them. Pure: the time (`now`), the words and the locale
// come in as arguments (the locale undefined is the system's).

const MIN = 60_000;

/** the words for a length: its units, and today / yesterday */
export interface TimeWords {
	h: string;
	min: string;
	s: string;
	today: string;
	yesterday: string;
}

/** a length in words: "1 h 5 min", "4 min 30 s", "12 s", "0 s" (no seconds once it has hours) */
export function hum(ms: number, words: Pick<TimeWords, 'h' | 'min' | 's'>): string {
	const total = Math.max(0, Math.round(ms / 1000));
	const h = Math.floor(total / 3600);
	const m = Math.floor((total % 3600) / 60);
	const s = total % 60;
	const out: string[] = [];
	if (h) out.push(`${h} ${words.h}`);
	if (m) out.push(`${m} ${words.min}`);
	if (s && !h) out.push(`${s} ${words.s}`);
	return out.length ? out.join(' ') : `0 ${words.s}`;
}

/** a length as a clock: "04:30", "1:05:00" (seconds rounded up) */
export function clockLength(ms: number): string {
	const total = Math.ceil(Math.max(0, ms) / 1000);
	const h = Math.floor(total / 3600);
	const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
	const s = String(total % 60).padStart(2, '0');
	return h ? `${h}:${m}:${s}` : `${m}:${s}`;
}

const hourMinute = (t: number, locale: string | undefined): string =>
	new Date(t).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });

/** a start time, to the minute, rounded down */
export const clockStart = (t: number, locale?: string): string =>
	hourMinute(Math.floor(t / MIN) * MIN, locale);

/** an end time, to the minute, rounded up */
export const clockEnd = (t: number, locale?: string): string =>
	hourMinute(Math.ceil(t / MIN) * MIN, locale);

/**
 * When a timer set to `dur` and started at `start` ends, as shown: the start shown plus the set length, its seconds
 * counted as a whole minute (a 14:30 timer started at 12:03 ends 12:18), so start and end always differ by the length.
 */
export const setEnd = (start: number, dur: number): number =>
	Math.floor(start / MIN) * MIN + Math.ceil(dur / MIN) * MIN;

/** the shown end of a timer that ran to its end */
export const clockSetEnd = (start: number, dur: number, locale?: string): string =>
	hourMinute(setEnd(start, dur), locale);

/** a running timer's estimated end: its set end while never paused, else when it is due (`at`) */
export const estimatedEnd = (
	start: number,
	dur: number,
	pausedMs: number,
	at: number,
	locale?: string
): string => (!pausedMs && dur ? clockSetEnd(start, dur, locale) : clockEnd(at, locale));

/** the start of the day of `t` (local time) */
export function dayStart(t: number): number {
	const d = new Date(t);
	d.setHours(0, 0, 0, 0);
	return d.getTime();
}

/** the next midnight after `t` (local time) */
export function nextMidnight(t: number): number {
	const d = new Date(t);
	d.setHours(24, 0, 0, 0);
	return d.getTime();
}

/** the Monday that starts the week of `t` */
export function weekStart(t: number): number {
	const d = new Date(dayStart(t));
	d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
	return d.getTime();
}

/** "Today", "Yesterday", or the date ("Dec 2", with the year when it is not this year's) */
export function dayText(t: number, now: number, words: TimeWords, locale?: string): string {
	const d = new Date(t);
	const n = new Date(now);
	if (d.toDateString() === n.toDateString()) return words.today;
	const y = new Date(now);
	y.setDate(n.getDate() - 1);
	if (d.toDateString() === y.toDateString()) return words.yesterday;
	return d.toLocaleDateString(locale, {
		month: 'short',
		day: 'numeric',
		...(d.getFullYear() === n.getFullYear() ? {} : { year: 'numeric' })
	});
}

/** a day header's date: "Wednesday, December 2, 2026" */
export const longDate = (t: number, locale?: string): string =>
	new Date(t).toLocaleDateString(locale, {
		weekday: 'long',
		month: 'long',
		day: 'numeric',
		year: 'numeric'
	});

/** a bar's tooltip date: "Wed, Dec 2" */
export const barDate = (t: number, locale?: string): string =>
	new Date(t).toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' });

/** a bar's label: the weekday (7 days) or the day of the month (30 days) */
export const barLabel = (t: number, week: boolean, locale?: string): string =>
	week
		? new Date(t).toLocaleDateString(locale, { weekday: 'short' })
		: new Date(t).toLocaleDateString(locale, { day: 'numeric' });

/** a share as a percentage, "42 %" or "42%" as the locale writes it */
export const percent = (share: number, locale?: string): string =>
	new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(share);
