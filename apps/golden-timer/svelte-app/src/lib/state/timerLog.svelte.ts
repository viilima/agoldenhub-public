// The timer log (`ff.tlog`) and the categories (`ff.tcats`) every timer and the log page share. Loaded once, with the
// earlier app's one-time category steps; every change is saved at once, whole. Entries are replaced, never edited in
// place, so the log is `$state.raw`.
import { readJson, writeJson } from '@agoldenhub/page';
import { cryptoRandom } from '@agoldenhub/types';
import {
	ACTIVE_KEY,
	capped,
	CATS_KEY,
	CATS_V2_KEY,
	CATS_V3_KEY,
	CATS_V4_KEY,
	CATS_V5_KEY,
	type Category,
	categoryById,
	categoryColor,
	type EntryStart,
	type EntryStatus,
	finishEntry,
	FORM_KEY,
	isLive,
	LOG_KEY,
	type LogEntry,
	LUNCH_CAT_KEY,
	MAX_MS,
	migrateCategories,
	newEntry,
	newId,
	parseCategories,
	parseLog,
	pauseEntry,
	PRESETS_KEY,
	resumeEntry,
	settleEntry
} from './timer-data.js';

/** reads the stores the category steps touch, runs the steps not done yet, writes back what changed */
function loadStores(): { cats: Category[]; log: LogEntry[] } {
	const done = {
		v2: readJson(CATS_V2_KEY) === true,
		v3: readJson(CATS_V3_KEY) === true,
		v4: readJson(CATS_V4_KEY) === true,
		v5: readJson(CATS_V5_KEY) === true,
		lunch: readJson(LUNCH_CAT_KEY) === true
	};
	const rawLog = readJson(LOG_KEY);
	if (done.v2 && done.v3 && done.v4 && done.v5 && done.lunch) {
		const cats = parseCategories(readJson(CATS_KEY)) ?? migrateCategories(emptyStore(rawLog)).cats;
		return { cats, log: parseLog(rawLog) };
	}
	const out = migrateCategories({
		cats: readJson(CATS_KEY),
		log: rawLog,
		active: readJson(ACTIVE_KEY),
		presets: readJson(PRESETS_KEY),
		form: readJson(FORM_KEY),
		done
	});
	if (!done.v2) {
		if (Array.isArray(out.log)) writeJson(LOG_KEY, out.log);
		if (Array.isArray(out.active)) writeJson(ACTIVE_KEY, out.active);
		if (Array.isArray(out.presets)) writeJson(PRESETS_KEY, out.presets);
		if (out.form !== null && out.form !== undefined) writeJson(FORM_KEY, out.form);
	}
	writeJson(CATS_KEY, out.cats);
	for (const key of [CATS_V2_KEY, CATS_V3_KEY, CATS_V4_KEY, CATS_V5_KEY, LUNCH_CAT_KEY])
		writeJson(key, true);
	return { cats: out.cats, log: parseLog(out.log) };
}

const emptyStore = (log: unknown) => ({
	cats: null,
	log,
	active: null,
	presets: null,
	form: null,
	done: { v2: true, v3: true, v4: true, v5: true, lunch: true }
});

const loaded = loadStores();

class Categories {
	list = $state.raw<readonly Category[]>(loaded.cats);

	byId(id: string): Category {
		return categoryById(this.list, id);
	}

	color(id: string): string {
		return categoryColor(this.list, id);
	}

	/** replaces the whole list (add, rename, recolour, delete), saved at once */
	set(list: readonly Category[]): void {
		this.list = list;
		writeJson(CATS_KEY, list);
	}
}

class TimerLog {
	/** oldest first */
	entries = $state.raw<readonly LogEntry[]>(loaded.log);

	get(id: string | null): LogEntry | undefined {
		return id ? this.entries.find((e) => e.id === id) : undefined;
	}

	/** a timer started: its running entry, returns its id */
	start(start: EntryStart, now = Date.now(), random: () => number = cryptoRandom): string {
		const entry = newEntry(start, newId(now, random), now);
		this.#write(capped([...this.entries, entry]));
		return entry.id;
	}

	pause(id: string | null, now = Date.now()): void {
		this.edit(id, (e) => pauseEntry(e, now));
	}

	resume(id: string | null, now = Date.now()): void {
		this.edit(id, (e) => resumeEntry(e, now));
	}

	/** a running or paused timer finished, was cancelled, or (an alarm) was missed */
	finish(id: string | null, status: EntryStatus, at = Date.now()): void {
		this.edit(id, (e) => finishEntry(e, status, at));
	}

	/** "+1 min" and the like: a longer set length, never past MAX_MS */
	addTime(id: string | null, ms: number): void {
		this.edit(id, (e) => (isLive(e) ? { ...e, dur: Math.min(MAX_MS, e.dur + ms) } : e));
	}

	/**
	 * Once at start, after every timer picked itself up again: entries a closed app left running that no timer goes
	 * on with (`live`: their ids) are finished or cancelled.
	 */
	settle(live: ReadonlySet<string>, now = Date.now()): void {
		if (!this.entries.some((e) => isLive(e) && !live.has(e.id))) return;
		this.#write(this.entries.map((e) => settleEntry(e, live, now)));
	}

	/** one entry changed by `change` (nothing happens for an unknown id) */
	edit(id: string | null, change: (e: LogEntry) => LogEntry): void {
		const at = id ? this.entries.findIndex((e) => e.id === id) : -1;
		const before = this.entries[at];
		if (!before) return;
		const after = change(before);
		if (after === before) return;
		this.#write(this.entries.with(at, after));
	}

	/** every entry through `change`; entries it returns null for are deleted */
	editAll(change: (e: LogEntry) => LogEntry | null): void {
		this.#write(this.entries.map(change).filter((e): e is LogEntry => e !== null));
	}

	#write(entries: LogEntry[]): void {
		this.entries = entries;
		writeJson(LOG_KEY, entries);
	}
}

export const categories = new Categories();
export const timerLog = new TimerLog();
