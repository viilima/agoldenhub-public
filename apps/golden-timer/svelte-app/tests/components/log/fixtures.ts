// Entries and a known state for the log's tests. Times are local: December 2026, the 2nd being a Wednesday.
import { categories, type Category, type LogEntry, logPrefs, timerLog } from '#lib/state/index.js';
import { logView } from '#lib/components/log/logView.svelte.js';

export const MIN = 60_000;
export const HOUR = 60 * MIN;

/** a time on a day of December 2026 */
export const dec = (day: number, hour: number, minute = 0): number =>
	new Date(2026, 11, day, hour, minute).getTime();

/** Wednesday 2 December 2026, noon */
export const NOW = dec(2, 12);

export const CATS: Category[] = [
	{ id: 'custom', name: 'Custom', color: 0 },
	{ id: 'random', name: 'Random timer', color: 1 },
	{ id: 'break', name: 'Break', color: 2 },
	{ id: 'lunch', name: 'Lunch', color: 5 },
	{ id: 'reading', name: 'Reading', color: 4 }
];

/** a finished five-minute timer on the 2nd at 9:00, unless told otherwise */
export function entry(over: Partial<LogEntry> & { id: string }): LogEntry {
	return {
		src: 'custom',
		label: 'Timer',
		cat: 'custom',
		dur: 5 * MIN,
		start: dec(2, 9),
		end: dec(2, 9, 5),
		status: 'completed',
		ran: 5 * MIN,
		pausedMs: 0,
		pauseAt: null,
		notes: '',
		archived: false,
		...over
	};
}

/** the log holds exactly these entries (oldest first) */
export function seed(entries: readonly LogEntry[]): void {
	timerLog.editAll(() => null);
	for (const e of entries) {
		const id = timerLog.start({ src: 'custom', label: '', cat: 'custom', dur: 0 });
		timerLog.edit(id, () => e);
	}
}

/** nothing saved, the test categories, notes and day groups off, the log page as at start */
export function reset(): void {
	localStorage.clear();
	seed([]);
	categories.set(CATS);
	logPrefs.setNotes(false);
	logPrefs.setGroupDay(false);
	localStorage.clear();
	logView.load();
}

export const saved = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? 'null');
