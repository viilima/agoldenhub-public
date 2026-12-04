// The log page's logic: pure functions on entries and categories. The time (`now`), randomness and category names
// come in as arguments; nothing here reads storage, the DOM or state.
import { CATEGORY_COLORS, type Category, isDone, isLive, type LogEntry } from '#lib/state/index.js';
import { newId } from '@agoldenhub/page';
import { nextMidnight } from './format.js';
import {
	CSV_COLUMNS,
	CSV_NO,
	CSV_STATUS,
	CSV_YES,
	CUSTOM_CATEGORY,
	type LogView,
	type StatusFilter
} from './presets.js';

const MIN = 60_000;

/* ---------- filters ---------- */

export interface LogFilter {
	view: LogView;
	/** searched for in the name, the note and the category's name, any case */
	query: string;
	/** category ids shown; empty is all */
	cats: readonly string[];
	status: StatusFilter;
}

export const catShown = (cats: readonly string[], id: string): boolean =>
	!cats.length || cats.includes(id);

export function statusShown(status: StatusFilter, e: LogEntry): boolean {
	if (!status) return true;
	if (status === 'running') return isLive(e);
	return e.status === status;
}

/** the entries of the log or the archive that pass the filters, newest first */
export function filterLog(
	entries: readonly LogEntry[],
	filter: LogFilter,
	nameOf: (cat: string) => string
): LogEntry[] {
	const q = filter.query.trim().toLowerCase();
	const archive = filter.view === 'archive';
	return entries
		.filter(
			(e) =>
				e.archived === archive &&
				catShown(filter.cats, e.cat) &&
				statusShown(filter.status, e) &&
				(!q || `${e.label} ${e.notes} ${nameOf(e.cat)}`.toLowerCase().includes(q))
		)
		.sort((a, b) => b.start - a.start);
}

/** the category filter without categories that no longer exist */
export const knownCats = (cats: readonly string[], list: readonly Category[]): string[] =>
	cats.filter((id) => list.some((c) => c.id === id));

/** how many entries are in the log and in the archive */
export function viewCounts(entries: readonly LogEntry[]): Record<LogView, number> {
	const archive = entries.filter((e) => e.archived).length;
	return { log: entries.length - archive, archive };
}

/** how many entries name each category */
export function countByCategory(entries: readonly LogEntry[]): Map<string, number> {
	const out = new Map<string, number>();
	for (const e of entries) out.set(e.cat, (out.get(e.cat) ?? 0) + 1);
	return out;
}

/* ---------- stats ---------- */

/** the time an entry counted: what it ran once finished, so far while it counts (paused time left out) */
export function countedMs(e: LogEntry, now: number): number {
	if (e.ran !== null) return e.ran;
	if (!isLive(e)) return 0;
	const upTo = e.status === 'paused' && e.pauseAt !== null ? e.pauseAt : now;
	return Math.max(0, upTo - e.start - e.pausedMs);
}

export interface LogStats {
	/** time finished timers ran, started today / this week */
	today: number;
	week: number;
	/** timers started this week */
	weekCount: number;
	/** the category with the most time this week; null with none */
	top: string | null;
}

/** the four stats, over the log and the archive, for the categories shown */
export function logStats(
	entries: readonly LogEntry[],
	cats: readonly string[],
	todayFrom: number,
	weekFrom: number
): LogStats {
	let today = 0;
	let week = 0;
	let weekCount = 0;
	const byCat = new Map<string, number>();
	for (const e of entries) {
		if (!catShown(cats, e.cat)) continue;
		if (e.start >= weekFrom) weekCount++;
		if (e.ran === null) continue;
		if (e.start >= todayFrom) today += e.ran;
		if (e.start >= weekFrom) {
			week += e.ran;
			byCat.set(e.cat, (byCat.get(e.cat) ?? 0) + e.ran);
		}
	}
	let top: string | null = null;
	for (const [cat, ms] of byCat) if (top === null || ms > (byCat.get(top) ?? 0)) top = cat;
	return { today, week, weekCount, top };
}

/* ---------- day groups ---------- */

/** the key a day is saved under (`ff.collapsed`, `ff.daynames`): "Wed Dec 02 2026", as the earlier app wrote it */
export const dayKey = (t: number): string => new Date(t).toDateString();

export type LogRow =
	| { kind: 'day'; key: string; start: number; count: number; ran: number; open: boolean }
	| { kind: 'entry'; entry: LogEntry };

/**
 * The rows to show: the first `shown` of `list` (newest first); grouped, each day starts with a header that counts
 * every entry of that day in `list`, and a folded day shows only its header.
 */
export function logRows(
	list: readonly LogEntry[],
	shown: number,
	grouped: boolean,
	collapsed: Readonly<Record<string, true>>
): LogRow[] {
	const page = list.slice(0, shown);
	if (!grouped) return page.map((entry) => ({ kind: 'entry', entry }));
	const totals = new Map<string, { count: number; ran: number }>();
	for (const e of list) {
		const t = totals.get(dayKey(e.start)) ?? { count: 0, ran: 0 };
		totals.set(dayKey(e.start), { count: t.count + 1, ran: t.ran + (e.ran ?? 0) });
	}
	const rows: LogRow[] = [];
	let last: string | null = null;
	for (const entry of page) {
		const key = dayKey(entry.start);
		const open = collapsed[key] !== true;
		if (key !== last) {
			last = key;
			const t = totals.get(key) ?? { count: 0, ran: 0 };
			rows.push({ kind: 'day', key, start: entry.start, count: t.count, ran: t.ran, open });
		}
		if (open) rows.push({ kind: 'entry', entry });
	}
	return rows;
}

/* ---------- archive ---------- */

/** an entry restored by hand stays in the log until the midnight after it was restored */
export const archiveBase = (e: LogEntry): number => Math.max(e.restoredAt ?? 0, e.end ?? e.start);

/** a finished entry moves to the archive at the first midnight after it ended (or was restored) */
export const dueForArchive = (e: LogEntry, now: number): boolean =>
	!e.archived && isDone(e) && now >= nextMidnight(archiveBase(e));

export const autoArchived = (e: LogEntry, now: number): LogEntry =>
	dueForArchive(e, now) ? { ...e, archived: true, autoArch: true } : e;

/** archived by hand (only finished entries can be) */
export const archived = (e: LogEntry): LogEntry =>
	isDone(e) && !e.archived ? { ...e, archived: true } : e;

/** back in the log, until the next midnight */
export const restored = (e: LogEntry, now: number): LogEntry =>
	e.archived ? { ...e, archived: false, restoredAt: now } : e;

/** an entry an older app marked `keep` (restored, then) is restored now, the mark dropped */
export function withoutKeep(e: LogEntry, now: number): LogEntry {
	if (!('keep' in e)) return e;
	const rest: Record<string, unknown> & LogEntry = { ...e, restoredAt: now };
	delete rest['keep'];
	return rest;
}

/** time left until the log moves to the archive, rounded up to the minute */
export const untilMidnight = (now: number): number =>
	Math.ceil((nextMidnight(now) - now) / MIN) * MIN;

/* ---------- one entry ---------- */

/** a finished timer that took a minute or more longer than set (it was paused): its whole length, to the minute */
export function overTotal(e: LogEntry): number | null {
	if (e.status !== 'completed' || e.end === null) return null;
	const all = e.end - e.start;
	return all - e.dur >= MIN ? Math.round(all / MIN) * MIN : null;
}

/* ---------- editing ---------- */

/** another category, the entry named after it (Custom keeps the name), as the earlier app's setCatAndName did */
export const withCategory = (e: LogEntry, cat: Category): LogEntry => ({
	...e,
	cat: cat.id,
	label: cat.id === CUSTOM_CATEGORY ? e.label : cat.name
});

/** a new category's id: "c", the time in base 36 and five random letters */
export const newCategoryId = (now: number, random: () => number): string =>
	`c${newId(now, random)}`;

/** the list with a new category, or null when the name is empty or already taken (any case) */
export function addCategory(
	list: readonly Category[],
	name: string,
	id: string
): Category[] | null {
	const n = name.trim();
	if (!n || list.some((c) => c.name.toLowerCase() === n.toLowerCase())) return null;
	return [...list, { id, name: n, color: list.length % CATEGORY_COLORS.length }];
}

/** the list with a category renamed, or null when the name is empty */
export function renameCategory(
	list: readonly Category[],
	id: string,
	name: string
): Category[] | null {
	const n = name.trim();
	return n ? list.map((c) => (c.id === id ? { ...c, name: n } : c)) : null;
}

/** the list with a category on its next colour */
export const recolorCategory = (list: readonly Category[], id: string): Category[] =>
	list.map((c) => (c.id === id ? { ...c, color: (c.color + 1) % CATEGORY_COLORS.length } : c));

/* ---------- CSV ---------- */

const csvCell = (value: string | number): string => {
	const text = String(value);
	return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};
const iso = (t: number | null): string => (t ? new Date(t).toISOString() : '');

/** every entry, oldest first, in the earlier app's columns */
export function csvOf(entries: readonly LogEntry[], nameOf: (cat: string) => string): string {
	const rows: (string | number)[][] = [[...CSV_COLUMNS]];
	for (const e of [...entries].sort((a, b) => a.start - b.start))
		rows.push([
			e.label,
			nameOf(e.cat),
			e.src,
			CSV_STATUS[e.status],
			Math.round(e.dur / 1000),
			e.ran === null ? '' : Math.round(e.ran / 1000),
			iso(e.start),
			iso(e.end),
			e.notes,
			e.archived ? CSV_YES : CSV_NO
		]);
	return rows.map((r) => r.map(csvCell).join(',')).join('\n');
}
