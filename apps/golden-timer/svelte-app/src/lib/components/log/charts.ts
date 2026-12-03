// The two charts' data and shapes: "Time by category" (a pie, in a -1…1 SVG square) and "Time per day" (stacked bars
// per category). Pure: entries, the categories shown and `now` come in as arguments.
import type { LogEntry } from '#lib/state/index.js';
import { dayStart } from './format.js';
import { catShown, countedMs } from './model.js';
import {
	HIST_BOTTOM,
	HIST_GAP,
	HIST_HEIGHT,
	HIST_LABEL_EVERY,
	HIST_TOP,
	type PieRange
} from './presets.js';

const MIN = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

/* ---------- pie ---------- */

export interface PieSlice {
	cat: string;
	ms: number;
	/** how many timers ran in it */
	runs: number;
	/** its share of the whole, 0…1 */
	share: number;
	/** its SVG path; null when it is the whole circle */
	path: string | null;
}

/** where the pie's period starts: today, this week (Monday) or always */
export const pieFrom = (range: PieRange, today: number, week: number): number =>
	range === 'day' ? today : range === 'week' ? week : 0;

/** a coordinate to 4 places, never "-0.0000" */
const coord = (v: number): string => (Math.abs(v) < 5e-5 ? 0 : v).toFixed(4);
const point = (a: number): string => `${coord(Math.cos(a))} ${coord(Math.sin(a))}`;

/** time per category of the entries started since `from` (running ones so far), biggest first */
export function pieSlices(
	entries: readonly LogEntry[],
	cats: readonly string[],
	from: number,
	now: number
): PieSlice[] {
	const by = new Map<string, { ms: number; runs: number }>();
	for (const e of entries) {
		if (e.start < from || !catShown(cats, e.cat)) continue;
		const ms = countedMs(e, now);
		if (ms <= 0) continue;
		const s = by.get(e.cat) ?? { ms: 0, runs: 0 };
		by.set(e.cat, { ms: s.ms + ms, runs: s.runs + 1 });
	}
	const sum = [...by.values()].reduce((a, s) => a + s.ms, 0);
	let angle = -Math.PI / 2;
	return [...by]
		.sort((a, b) => b[1].ms - a[1].ms)
		.map(([cat, { ms, runs }]) => {
			const share = ms / sum;
			if (share >= 0.9999) return { cat, ms, runs, share, path: null };
			const end = angle + share * 2 * Math.PI;
			const path = `M0 0L${point(angle)}A1 1 0 ${share > 0.5 ? 1 : 0} 1 ${point(end)}Z`;
			angle = end;
			return { cat, ms, runs, share, path };
		});
}

/* ---------- bars ---------- */

export interface HistColumn {
	/** the day's start */
	day: number;
	/** time per category, biggest first */
	parts: { cat: string; ms: number }[];
	total: number;
}

/** the last `days` days, today last, each with its time per category (running timers so far) */
export function histColumns(
	entries: readonly LogEntry[],
	cats: readonly string[],
	days: number,
	now: number
): HistColumn[] {
	const first = new Date(dayStart(now));
	first.setDate(first.getDate() - (days - 1));
	const from = first.getTime();
	const by = Array.from({ length: days }, () => new Map<string, number>());
	for (const e of entries) {
		if (!catShown(cats, e.cat)) continue;
		const ms = countedMs(e, now);
		const day = by[Math.round((dayStart(e.start) - from) / DAY)];
		if (ms <= 0 || !day) continue;
		day.set(e.cat, (day.get(e.cat) ?? 0) + ms);
	}
	return by.map((map, i) => {
		const d = new Date(from);
		d.setDate(first.getDate() + i);
		const parts = [...map].map(([cat, ms]) => ({ cat, ms })).sort((a, b) => b.ms - a.ms);
		return { day: d.getTime(), parts, total: parts.reduce((a, p) => a + p.ms, 0) };
	});
}

/** the gridline step for the tallest bar: 15 min, 1 h, 2 h or 4 h */
export function histStep(max: number): number {
	if (max <= HOUR) return 15 * MIN;
	if (max <= 4 * HOUR) return HOUR;
	if (max <= 12 * HOUR) return 2 * HOUR;
	return 4 * HOUR;
}

export interface HistBar {
	key: string;
	cat: string;
	ms: number;
	day: number;
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface HistLayout {
	bars: HistBar[];
	/** gridlines: their height and value */
	grid: { y: number; ms: number }[];
	/** day labels under the bars: their middle and day */
	labels: { x: number; day: number }[];
}

/** the bars, gridlines and labels for a chart `width` wide (null when no day has any time) */
export function histLayout(cols: readonly HistColumn[], width: number): HistLayout | null {
	const max = Math.max(0, ...cols.map((c) => c.total));
	if (!max) return null;
	const step = histStep(max);
	const top = Math.ceil(max / step) * step;
	const y = (v: number): number =>
		HIST_TOP + (HIST_HEIGHT - HIST_TOP - HIST_BOTTOM) * (1 - v / top);
	const room = width / cols.length;
	const gap = Math.max(1, room * HIST_GAP);
	const grid: HistLayout['grid'] = [];
	for (let v = step; v <= top; v += step) grid.push({ y: y(v), ms: v });
	const bars: HistBar[] = [];
	const labels: HistLayout['labels'] = [];
	cols.forEach((c, i) => {
		const x = i * room + gap / 2;
		const w = room - gap;
		let acc = 0;
		for (const p of c.parts) {
			bars.push({
				key: `${c.day}-${p.cat}`,
				cat: p.cat,
				ms: p.ms,
				day: c.day,
				x,
				y: y(acc + p.ms),
				w,
				h: Math.max(0.5, y(acc) - y(acc + p.ms))
			});
			acc += p.ms;
		}
		if (cols.length <= 7 || i % HIST_LABEL_EVERY === 0 || i === cols.length - 1)
			labels.push({ x: x + w / 2, day: c.day });
	});
	return { bars, grid, labels };
}

export interface HistSummary {
	total: number;
	/** a day's average, to the minute, at least a minute */
	average: number;
	/** days with any time */
	active: number;
	days: number;
}

export function histSummary(cols: readonly HistColumn[]): HistSummary {
	const total = cols.reduce((a, c) => a + c.total, 0);
	const days = cols.length;
	return {
		total,
		average: Math.max(MIN, Math.round(total / Math.max(1, days) / MIN) * MIN),
		active: cols.filter((c) => c.total).length,
		days
	};
}
