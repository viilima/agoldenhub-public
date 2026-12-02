import { describe, expect, test } from 'vitest';
import {
	addCategory,
	archived,
	autoArchived,
	countByCategory,
	countedMs,
	csvOf,
	dayKey,
	dueForArchive,
	filterLog,
	knownCats,
	type LogFilter,
	logRows,
	logStats,
	newCategoryId,
	overTotal,
	recolorCategory,
	renameCategory,
	restored,
	untilMidnight,
	viewCounts,
	withCategory,
	withoutKeep
} from '#lib/components/log/model.js';
import type { LogEntry } from '#lib/state/index.js';
import { CATS, dec, entry, HOUR, MIN } from './fixtures.js';

const nameOf = (cat: string): string => CATS.find((c) => c.id === cat)?.name ?? 'Custom';
const ALL: LogFilter = { view: 'log', query: '', cats: [], status: '' };
const ids = (list: readonly LogEntry[]): string[] => list.map((e) => e.id);

describe('filters', () => {
	const log = [
		entry({ id: 'a', label: 'Call back', start: dec(1, 9), cat: 'break' }),
		entry({ id: 'b', label: 'Lunch', start: dec(2, 12), cat: 'lunch', notes: 'Pizza day' }),
		entry({ id: 'c', status: 'cancelled', start: dec(2, 8), ran: 0 }),
		entry({ id: 'd', status: 'paused', end: null, ran: null, start: dec(2, 11) }),
		entry({ id: 'e', status: 'missed', start: dec(2, 7) }),
		entry({ id: 'f', archived: true, start: dec(2, 10) })
	];

	test('the log shows what is not archived, newest first', () => {
		expect(ids(filterLog(log, ALL, nameOf))).toEqual(['b', 'd', 'c', 'e', 'a']);
	});

	test('the archive shows only archived entries', () => {
		expect(ids(filterLog(log, { ...ALL, view: 'archive' }, nameOf))).toEqual(['f']);
	});

	test('the search finds names, notes and category names, any case', () => {
		expect(ids(filterLog(log, { ...ALL, query: 'pizza' }, nameOf))).toEqual(['b']);
		expect(ids(filterLog(log, { ...ALL, query: 'CALL' }, nameOf))).toEqual(['a']);
		expect(ids(filterLog(log, { ...ALL, query: 'break' }, nameOf))).toEqual(['a']);
	});

	test('picked categories show only theirs', () => {
		expect(ids(filterLog(log, { ...ALL, cats: ['break', 'lunch'] }, nameOf))).toEqual(['b', 'a']);
	});

	test('each status shows its own; "running" takes paused ones too', () => {
		expect(ids(filterLog(log, { ...ALL, status: 'cancelled' }, nameOf))).toEqual(['c']);
		expect(ids(filterLog(log, { ...ALL, status: 'missed' }, nameOf))).toEqual(['e']);
		expect(ids(filterLog(log, { ...ALL, status: 'completed' }, nameOf))).toEqual(['b', 'a']);
		expect(ids(filterLog(log, { ...ALL, status: 'running' }, nameOf))).toEqual(['d']);
	});

	test('deleted categories drop out of the filter', () => {
		expect(knownCats(['break', 'gone'], CATS)).toEqual(['break']);
	});

	test('counts per view and per category', () => {
		expect(viewCounts(log)).toEqual({ log: 5, archive: 1 });
		expect(countByCategory(log).get('custom')).toBe(4);
	});
});

describe('stats', () => {
	const today = dec(2, 0);
	const week = new Date(2026, 10, 30).getTime();

	test('today and this week add up finished time; the week counts every timer started', () => {
		const log = [
			entry({ id: 'a', start: dec(2, 9), ran: 10 * MIN, cat: 'break' }),
			entry({ id: 'b', start: dec(1, 9), ran: 20 * MIN, cat: 'lunch' }),
			entry({ id: 'c', start: dec(2, 10), status: 'running', ran: null, end: null }),
			entry({ id: 'd', start: dec(20, 9) - 30 * 86_400_000, ran: HOUR })
		];
		expect(logStats(log, [], today, week)).toEqual({
			today: 10 * MIN,
			week: 30 * MIN,
			weekCount: 3,
			top: 'lunch'
		});
	});

	test('the stats follow the category filter', () => {
		const log = [entry({ id: 'a', cat: 'break' }), entry({ id: 'b', cat: 'lunch' })];
		expect(logStats(log, ['break'], today, week)).toMatchObject({ weekCount: 1, top: 'break' });
	});

	test('no time is no top category', () => {
		expect(logStats([], [], today, week)).toEqual({ today: 0, week: 0, weekCount: 0, top: null });
	});

	test('a running timer counts so far, a paused one up to its pause, paused time left out', () => {
		const now = dec(2, 12);
		expect(
			countedMs(
				entry({
					id: 'r',
					status: 'running',
					ran: null,
					end: null,
					start: dec(2, 11),
					pausedMs: 5 * MIN
				}),
				now
			)
		).toBe(55 * MIN);
		expect(
			countedMs(
				entry({
					id: 'p',
					status: 'paused',
					ran: null,
					end: null,
					start: dec(2, 11),
					pauseAt: dec(2, 11, 20)
				}),
				now
			)
		).toBe(20 * MIN);
		expect(countedMs(entry({ id: 'x', status: 'cancelled', ran: null }), now)).toBe(0);
	});
});

describe('day groups', () => {
	const list = [
		entry({ id: 'a', start: dec(2, 11), ran: 10 * MIN }),
		entry({ id: 'b', start: dec(2, 9), ran: 5 * MIN }),
		entry({ id: 'c', start: dec(1, 9), ran: null, status: 'cancelled' })
	];

	test('the key is the date as the earlier app wrote it', () => {
		expect(dayKey(dec(2, 9))).toBe('Wed Dec 02 2026');
	});

	test('ungrouped, the first entries only', () => {
		expect(logRows(list, 2, false, {})).toEqual([
			{ kind: 'entry', entry: list[0] },
			{ kind: 'entry', entry: list[1] }
		]);
	});

	test('grouped, each day starts with its count and time', () => {
		const rows = logRows(list, 50, true, {});
		expect(rows.map((r) => (r.kind === 'day' ? r.key : r.entry.id))).toEqual([
			'Wed Dec 02 2026',
			'a',
			'b',
			'Tue Dec 01 2026',
			'c'
		]);
		expect(rows[0]).toMatchObject({ count: 2, ran: 15 * MIN, open: true });
	});

	test('a day counts all its entries, also those past the page', () => {
		expect(logRows(list, 1, true, {})[0]).toMatchObject({ count: 2 });
	});

	test('a folded day shows only its header', () => {
		const rows = logRows(list, 50, true, { 'Wed Dec 02 2026': true });
		expect(rows.map((r) => (r.kind === 'day' ? r.open : r.entry.id))).toEqual([false, true, 'c']);
	});
});

describe('archive', () => {
	const done = entry({ id: 'a', end: dec(2, 9, 5) });

	test('a finished entry moves at the first midnight after it ended', () => {
		expect(dueForArchive(done, dec(2, 23, 59))).toBe(false);
		expect(dueForArchive(done, dec(3, 0))).toBe(true);
		expect(autoArchived(done, dec(3, 0))).toMatchObject({ archived: true, autoArch: true });
	});

	test('running entries and archived ones stay as they are', () => {
		const running = entry({ id: 'r', status: 'running', end: null, ran: null, start: dec(1, 9) });
		expect(autoArchived(running, dec(3, 0))).toBe(running);
		const gone = { ...done, archived: true };
		expect(autoArchived(gone, dec(3, 0))).toBe(gone);
	});

	test('an entry without an end counts from its start', () => {
		expect(dueForArchive(entry({ id: 'x', end: null, start: dec(1, 9) }), dec(2, 0))).toBe(true);
	});

	test('a restored entry stays until the midnight after it was restored', () => {
		const back = restored({ ...done, archived: true }, dec(5, 10));
		expect(back).toMatchObject({ archived: false, restoredAt: dec(5, 10) });
		expect(dueForArchive(back, dec(5, 23))).toBe(false);
		expect(dueForArchive(back, dec(6, 0))).toBe(true);
	});

	test('only finished entries are archived by hand', () => {
		expect(archived(done).archived).toBe(true);
		const live = entry({ id: 'r', status: 'running', end: null, ran: null });
		expect(archived(live)).toBe(live);
	});

	test('an entry an older app marked keep is restored now, without the mark', () => {
		const old = { ...done, keep: true };
		const after = withoutKeep(old, dec(2, 10));
		expect(after).not.toHaveProperty('keep');
		expect(after.restoredAt).toBe(dec(2, 10));
		expect(withoutKeep(done, dec(2, 10))).toBe(done);
	});

	test('midnight is counted to the minute, rounded up', () => {
		expect(untilMidnight(dec(2, 12))).toBe(12 * HOUR);
		expect(untilMidnight(dec(2, 23, 59) + 30_000)).toBe(MIN);
	});
});

describe('one entry', () => {
	test('a finished timer that took a minute longer shows its whole length', () => {
		const late = entry({ id: 'a', start: dec(2, 9), end: dec(2, 9, 7), dur: 5 * MIN });
		expect(overTotal(late)).toBe(7 * MIN);
		expect(overTotal(entry({ id: 'b' }))).toBeNull();
		expect(overTotal(entry({ id: 'c', status: 'cancelled', end: dec(2, 10) }))).toBeNull();
	});

	test('another category names the entry after it, except Custom', () => {
		const e = entry({ id: 'a', label: 'My thing', cat: 'break' });
		expect(withCategory(e, { id: 'lunch', name: 'Lunch', color: 5 })).toMatchObject({
			cat: 'lunch',
			label: 'Lunch'
		});
		expect(withCategory(e, { id: 'custom', name: 'Custom', color: 0 })).toMatchObject({
			cat: 'custom',
			label: 'My thing'
		});
	});
});

describe('categories', () => {
	test('a new id is c, the time in base 36 and five letters', () => {
		expect(newCategoryId(36 ** 3, () => 0.5)).toBe('c1000iiiii');
	});

	test('adding takes a trimmed new name and the next colour', () => {
		expect(addCategory(CATS, '  Focus ', 'cx')?.at(-1)).toEqual({
			id: 'cx',
			name: 'Focus',
			color: 5
		});
	});

	test('adding refuses an empty name or one already taken', () => {
		expect(addCategory(CATS, '  ', 'cx')).toBeNull();
		expect(addCategory(CATS, 'break', 'cx')).toBeNull();
	});

	test('renaming refuses an empty name', () => {
		expect(renameCategory(CATS, 'break', ' Pause ')?.[2]?.name).toBe('Pause');
		expect(renameCategory(CATS, 'break', ' ')).toBeNull();
	});

	test('the colour goes round', () => {
		expect(recolorCategory(CATS, 'break')[2]?.color).toBe(3);
		expect(recolorCategory([{ id: 'x', name: 'X', color: 7 }], 'x')[0]?.color).toBe(0);
	});
});

describe('CSV', () => {
	test('every entry, oldest first, in the earlier columns, with quotes where needed', () => {
		const csv = csvOf(
			[
				entry({
					id: 'b',
					start: Date.UTC(2026, 11, 2, 10),
					end: null,
					ran: null,
					status: 'running',
					notes: 'say "hi", then\ngo',
					archived: true
				}),
				entry({
					id: 'a',
					label: 'Break',
					cat: 'break',
					start: Date.UTC(2026, 11, 2, 9),
					end: Date.UTC(2026, 11, 2, 9, 5)
				})
			],
			nameOf
		);
		expect(csv.split('\n')[0]).toBe(
			'name,category,source,status,set_seconds,ran_seconds,started,ended,notes,archived'
		);
		expect(csv.split('\n')[1]).toBe(
			'Break,Break,custom,Finished,300,300,2026-12-02T09:00:00.000Z,2026-12-02T09:05:00.000Z,,no'
		);
		expect(csv).toContain(
			'Timer,Custom,custom,Running,300,,2026-12-02T10:00:00.000Z,,"say ""hi"", then\ngo",yes'
		);
	});

	test('an empty log is the header alone', () => {
		expect(csvOf([], nameOf).split('\n')).toHaveLength(1);
	});
});
