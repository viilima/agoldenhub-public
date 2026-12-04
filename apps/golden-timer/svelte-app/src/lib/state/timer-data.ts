// The timer log and its categories, as the earlier aGoldenTimer kept them (`ff.tlog`, `ff.tcats`): the stored shapes,
// the parsers that turn a stored value (unknown) into a valid one, and pure functions on entries. Every timer writes
// here (the random timer, custom timers), the log page reads it. No clock, storage or state in this file: `now` and
// ids come in as arguments.
import {
	type Saved,
	savedFrom,
	savedList,
	savedListById,
	savedNumber,
	savedPick,
	savedRecord,
	savedText,
	savedTrue
} from '@agoldenhub/page';
import { asNumber, isRecord } from '@agoldenhub/types';
import * as v from 'valibot';

export const LOG_KEY = 'ff.tlog';
export const CATS_KEY = 'ff.tcats';
/** one-time category changes the earlier app made, each noted by a key once done */
export const CATS_V2_KEY = 'ff.catsV2';
export const CATS_V3_KEY = 'ff.catsV3';
export const CATS_V4_KEY = 'ff.catsV4';
export const CATS_V5_KEY = 'ff.catsV5';
export const LUNCH_CAT_KEY = 'ff.lunchCat';
/** stores that name a category (`cat`), changed by the V2 step too */
export const ACTIVE_KEY = 'ff.tactive';
export const PRESETS_KEY = 'ff.tpresets';
export const FORM_KEY = 'ff.tform';

/** the `src` of an alarm countdown's entry: it can't be run again as a timer */
export const ALARM_SOURCE = 'alarm';

/** the log keeps this many entries, the oldest dropped first */
export const LOG_CAP = 2000;
/** the longest a timer can be (ms) */
export const MAX_MS = 24 * 3600 * 1000;

export type EntryStatus = 'running' | 'paused' | 'completed' | 'cancelled' | 'missed';
const STATUSES: readonly EntryStatus[] = ['running', 'paused', 'completed', 'cancelled', 'missed'];

/** one timer in the log, in the earlier app's shape (times are epoch ms, lengths ms) */
export interface LogEntry {
	readonly id: string;
	/** what made it: 'custom' (Timers page), 'random' (the random timer), 'alarm' */
	readonly src: string;
	readonly label: string;
	/** a category id (`Category.id`) */
	readonly cat: string;
	/** its set length; "+1 min" makes it longer */
	readonly dur: number;
	readonly start: number;
	/** when it finished or was cancelled; null while it runs */
	readonly end: number | null;
	readonly status: EntryStatus;
	/** how long it really counted (paused time left out); null until it finished */
	readonly ran: number | null;
	/** all its paused time so far */
	readonly pausedMs: number;
	/** when its current pause began; null while not paused */
	readonly pauseAt: number | null;
	readonly notes: string;
	readonly archived: boolean;
	/** archived at midnight by itself (not by the user) */
	readonly autoArch?: boolean;
	/** taken back out of the archive at this time: it stays in the log until the next midnight */
	readonly restoredAt?: number;
}

/** what a timer gives when it starts: the log fills in the rest */
export interface EntryStart {
	readonly src: string;
	readonly label: string;
	readonly cat: string;
	readonly dur: number;
	readonly notes?: string;
}

export interface Category {
	readonly id: string;
	readonly name: string;
	/** an index into CATEGORY_COLORS */
	readonly color: number;
}

/** the categories' colours, by index (the earlier app's palette; saved categories store the index) */
export const CATEGORY_COLORS = [
	'#e3b341',
	'#ff6b3d',
	'#e3b341',
	'#7aa7ff',
	'#c88cff',
	'#ff8fb1',
	'#c7d36b',
	'#9aa1ad'
] as const;

/** a new device's categories; their names are saved data, kept in the words the earlier app saved them in */
export const DEFAULT_CATEGORIES: readonly Category[] = [
	{ id: 'custom', name: 'Custom', color: 0 },
	{ id: 'random', name: 'Random timer', color: 1 },
	{ id: 'break', name: 'Break', color: 2 },
	{ id: 'lunch', name: 'Lunch', color: 5 },
	{ id: 'aftercall', name: 'After call', color: 3 },
	{ id: 'techissue', name: 'Technical issue', color: 6 },
	{ id: 'reading', name: 'Reading', color: 4 },
	{ id: 'beforetransfer', name: 'Before transfer', color: 7 }
];

const category = (id: string): Category =>
	DEFAULT_CATEGORIES.find((c) => c.id === id) ?? { id, name: id, color: 0 };

/** a time (epoch ms): a number above 0, else null */
const Time: Saved<number | null> = savedFrom(
	(value) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null),
	null
);
/** a length of time, 0 or more */
const Ms: Saved<number> = v.fallback(
	v.pipe(
		savedNumber(),
		v.transform((ms) => Math.max(0, ms))
	),
	0
);

/** an entry's own fields, in the order they are written */
const EntryFields = v.object({
	id: v.pipe(v.string(), v.nonEmpty()),
	src: savedText('custom'),
	label: savedText(),
	cat: v.fallback(
		v.pipe(
			savedText('custom'),
			v.transform((cat) => cat || 'custom')
		),
		'custom'
	),
	dur: Ms,
	start: v.pipe(v.number(), v.finite(), v.gtValue(0)),
	end: Time,
	status: savedPick(STATUSES, 'completed'),
	ran: savedFrom(
		(ran) => (ran === null || ran === undefined ? null : Math.max(0, asNumber(ran))),
		null
	),
	pausedMs: Ms,
	pauseAt: Time,
	notes: savedText(),
	archived: savedTrue,
	autoArch: savedTrue,
	restoredAt: Time
});

/** a stored entry with an id and a start; unknown fields are kept as they are, where they are */
const EntrySchema: Saved<LogEntry> = v.pipe(
	savedRecord,
	v.check((stored) => v.is(EntryFields, stored)),
	v.transform((stored) => {
		const { autoArch, restoredAt, ...fields } = v.parse(EntryFields, stored);
		// the optional fields are only added back when valid: an unchecked copy must not ride along in `...extras`
		const extras = Object.fromEntries(
			Object.entries(stored).filter(([key]) => key !== 'autoArch' && key !== 'restoredAt')
		);
		return {
			...extras,
			...fields,
			...(autoArch ? { autoArch } : {}),
			...(restoredAt === null ? {} : { restoredAt })
		};
	})
);

/** one stored entry, or null when it has no id or no start; unknown fields are kept as they are */
export function parseEntry(value: unknown): LogEntry | null {
	const entry = v.safeParse(EntrySchema, value);
	return entry.success ? entry.output : null;
}

/** the stored log: oldest first, entries that make no sense dropped, at most LOG_CAP */
export const parseLog = (value: unknown): LogEntry[] =>
	capped(v.parse(savedList(EntrySchema), value));

const CategorySchema: Saved<Category> = v.pipe(
	savedRecord,
	v.object({
		id: v.pipe(v.string(), v.nonEmpty()),
		name: savedText(),
		color: v.fallback(
			v.pipe(
				savedNumber(),
				v.transform((color) => Math.max(0, Math.floor(color)))
			),
			0
		)
	}),
	v.transform((c) => ({ ...c, name: c.name || c.id }))
);

/** the stored categories, or null when there are none (a new device gets DEFAULT_CATEGORIES) */
export const parseCategories = (value: unknown): Category[] | null =>
	Array.isArray(value) ? v.parse(savedListById(CategorySchema), value) : null;

/** the newest LOG_CAP entries */
export const capped = (log: readonly LogEntry[]): LogEntry[] =>
	log.length > LOG_CAP ? log.slice(log.length - LOG_CAP) : [...log];

/** a new running entry */
export function newEntry(start: EntryStart, id: string, now: number): LogEntry {
	return {
		id,
		src: start.src,
		label: start.label,
		cat: start.cat,
		dur: Math.max(0, start.dur),
		start: now,
		end: null,
		status: 'running',
		ran: null,
		pausedMs: 0,
		pauseAt: null,
		notes: start.notes ?? '',
		archived: false
	};
}

/** still counting (running or paused) */
export const isLive = (e: LogEntry): boolean => e.status === 'running' || e.status === 'paused';
/** finished one way or another: it can be archived */
export const isDone = (e: LogEntry): boolean => !isLive(e);

/** a live entry finished (`completed`, `cancelled`, `missed`) at `at`: its time counted is worked out */
export function finishEntry(e: LogEntry, status: EntryStatus, at: number): LogEntry {
	if (!isLive(e)) return e;
	const pausedMs = e.pauseAt === null ? e.pausedMs : e.pausedMs + Math.max(0, at - e.pauseAt);
	return {
		...e,
		status,
		end: at,
		ran: Math.max(0, at - e.start - pausedMs),
		pausedMs,
		pauseAt: null
	};
}

export function pauseEntry(e: LogEntry, now: number): LogEntry {
	return e.status === 'running' ? { ...e, status: 'paused', pauseAt: now } : e;
}

export function resumeEntry(e: LogEntry, now: number): LogEntry {
	if (e.status !== 'paused') return e;
	return {
		...e,
		status: 'running',
		pausedMs: e.pausedMs + Math.max(0, now - (e.pauseAt ?? now)),
		pauseAt: null
	};
}

/**
 * Entries a closed app left running or paused that no timer goes on with (not in `live`): one whose time ran out
 * finished; any other was cancelled.
 */
export function settleEntry(e: LogEntry, live: ReadonlySet<string>, now: number): LogEntry {
	if (!isLive(e) || live.has(e.id)) return e;
	const due = e.start + e.pausedMs + e.dur;
	if (e.status === 'running' && e.dur && due <= now)
		return { ...e, status: 'completed', end: due, ran: e.dur, pauseAt: null };
	return { ...e, status: 'cancelled', end: e.end ?? now, ran: null, pauseAt: null };
}

/** a stored list of things that name a category, each `cat` passed through `map` (the V2 step) */
function renamed(list: unknown, map: (id: string) => string): unknown {
	if (!Array.isArray(list)) return list;
	const items: readonly unknown[] = list;
	return items.map((x) =>
		isRecord(x) && typeof x['cat'] === 'string' ? { ...x, cat: map(x['cat']) } : x
	);
}

/** what the category steps found in storage, and what they change */
export interface CategoryStore {
	cats: unknown;
	log: unknown;
	active: unknown;
	presets: unknown;
	form: unknown;
	/** which one-time steps were done (V2, V3, V4, V5, lunch) */
	done: { v2: boolean; v3: boolean; v4: boolean; v5: boolean; lunch: boolean };
}

/**
 * The earlier app's one-time category steps, in its order: V2 replaced Focus and General by Custom (in every store
 * that names a category); V3, V4, V5 and "lunch" each added categories once (they could be deleted after). Custom and
 * Random timer are always there. Returns the categories and the stores to write back (all steps then done).
 */
export function migrateCategories(store: CategoryStore): Omit<CategoryStore, 'cats'> & {
	cats: Category[];
} {
	let cats = parseCategories(store.cats) ?? [...DEFAULT_CATEGORIES];
	let { log, active, presets, form } = store;
	const add = (id: string): void => {
		if (!cats.some((c) => c.id === id)) cats.push(category(id));
	};
	if (!store.done.v2) {
		const map = (id: string): string => (id === 'general' || id === 'focus' ? 'custom' : id);
		log = renamed(log, map);
		active = renamed(active, map);
		presets = renamed(presets, map);
		if (isRecord(form) && typeof form['cat'] === 'string')
			form = { ...form, cat: map(form['cat']) };
		cats = cats.filter((c) => c.id !== 'general' && c.id !== 'focus');
	}
	if (!cats.some((c) => c.id === 'custom')) cats.unshift(category('custom'));
	if (!store.done.v3) {
		add('aftercall');
		add('techissue');
	}
	if (!store.done.v4) add('reading');
	if (!store.done.v5) add('beforetransfer');
	add('random');
	if (!store.done.lunch) add('lunch');
	return {
		cats,
		log,
		active,
		presets,
		form,
		done: { v2: true, v3: true, v4: true, v5: true, lunch: true }
	};
}

/** a category by id, or Custom when it was deleted */
export function categoryById(cats: readonly Category[], id: string): Category {
	return cats.find((c) => c.id === id) ?? cats.find((c) => c.id === 'custom') ?? category('custom');
}

/** a category's colour */
export const categoryColor = (cats: readonly Category[], id: string): string =>
	CATEGORY_COLORS[categoryById(cats, id).color % CATEGORY_COLORS.length] ?? CATEGORY_COLORS[0];
