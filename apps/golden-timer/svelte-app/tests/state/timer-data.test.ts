import { describe, expect, test } from 'vitest';
import {
	capped,
	categoryById,
	categoryColor,
	CATEGORY_COLORS,
	DEFAULT_CATEGORIES,
	finishEntry,
	LOG_CAP,
	type LogEntry,
	migrateCategories,
	newEntry,
	newId,
	parseCategories,
	parseEntry,
	parseLog,
	pauseEntry,
	resumeEntry,
	settleEntry
} from '#lib/state/timer-data.js';

const T0 = 1_796_000_000_000;
const running = (over: Partial<LogEntry> = {}): LogEntry => ({
	...newEntry({ src: 'custom', label: 'Tea', cat: 'break', dur: 300_000 }, 'a', T0),
	...over
});
const allDone = { v2: true, v3: true, v4: true, v5: true, lunch: true };

describe('parseEntry / parseLog', () => {
	test('a saved entry of the earlier app is read as it was, unknown fields kept', () => {
		const saved = {
			id: 'x1',
			src: 'random',
			label: 'Random timer',
			cat: 'random',
			dur: 90_000,
			start: T0,
			end: T0 + 90_000,
			status: 'completed',
			ran: 90_000,
			pausedMs: 0,
			pauseAt: null,
			notes: 'n',
			archived: true,
			autoArch: true,
			dev: 'phone'
		};
		expect(parseEntry(saved)).toEqual(saved);
	});
	test('wrong types become defaults; no id or no start drops it', () => {
		expect(parseEntry({ id: 'x', start: T0, status: 'weird', dur: 'long', cat: 5 })).toMatchObject({
			status: 'completed',
			dur: 0,
			cat: 'custom',
			end: null,
			ran: null,
			archived: false
		});
		expect(parseEntry({ start: T0 })).toBeNull();
		expect(parseEntry({ id: 'x' })).toBeNull();
		expect(parseEntry('x')).toBeNull();
	});
	test('a broken restoredAt or autoArch is dropped, so the entry still moves to the archive', () => {
		const entry = parseEntry({
			id: 'x',
			start: T0,
			end: T0 + 1000,
			status: 'completed',
			restoredAt: 'abc',
			autoArch: 'yes'
		});
		expect(entry).not.toHaveProperty('restoredAt');
		expect(entry).not.toHaveProperty('autoArch');
		expect(parseEntry({ id: 'x', start: T0, restoredAt: T0 + 5 })).toHaveProperty(
			'restoredAt',
			T0 + 5
		);
	});
	test('a log that is no list is empty; a long one keeps the newest LOG_CAP', () => {
		for (const v of [null, 'x', {}, 5]) expect(parseLog(v)).toEqual([]);
		const many = Array.from({ length: LOG_CAP + 3 }, (_, i) => ({ id: `e${i}`, start: T0 + i }));
		const log = parseLog(many);
		expect(log).toHaveLength(LOG_CAP);
		expect(log[0]?.id).toBe('e3');
		expect(capped(log)).toHaveLength(LOG_CAP);
	});
});

describe('an entry through its life', () => {
	test('paused, resumed and finished: the paused time is left out of what ran', () => {
		let e = pauseEntry(running(), T0 + 60_000);
		expect(e).toMatchObject({ status: 'paused', pauseAt: T0 + 60_000 });
		e = resumeEntry(e, T0 + 100_000);
		expect(e).toMatchObject({ status: 'running', pausedMs: 40_000, pauseAt: null });
		e = finishEntry(e, 'completed', T0 + 340_000);
		expect(e).toMatchObject({ status: 'completed', end: T0 + 340_000, ran: 300_000 });
	});
	test('finished while paused counts the pause up to then', () => {
		const e = finishEntry(pauseEntry(running(), T0 + 10_000), 'cancelled', T0 + 50_000);
		expect(e).toMatchObject({ status: 'cancelled', pausedMs: 40_000, ran: 10_000, pauseAt: null });
	});
	test('a finished entry stays as it is', () => {
		const done = finishEntry(running(), 'completed', T0 + 1000);
		expect(finishEntry(done, 'cancelled', T0 + 9000)).toBe(done);
		expect(pauseEntry(done, T0)).toBe(done);
		expect(resumeEntry(running(), T0)).toEqual(running());
	});
});

describe('settleEntry: what a closed app left running', () => {
	test('a timer still going on is left alone', () => {
		const e = running();
		expect(settleEntry(e, new Set(['a']), T0 + 999_999)).toBe(e);
	});
	test('its time ran out: finished when it was due', () => {
		expect(settleEntry(running(), new Set(), T0 + 400_000)).toMatchObject({
			status: 'completed',
			end: T0 + 300_000,
			ran: 300_000
		});
	});
	test('still had time, or was paused: cancelled', () => {
		expect(settleEntry(running(), new Set(), T0 + 100_000)).toMatchObject({
			status: 'cancelled',
			end: T0 + 100_000,
			ran: null
		});
		expect(settleEntry(pauseEntry(running(), T0 + 1), new Set(), T0 + 900_000).status).toBe(
			'cancelled'
		);
	});
});

describe('categories', () => {
	test('saved ones are read, duplicates and broken ones dropped; none saved is null', () => {
		expect(
			parseCategories([
				{ id: 'a', name: 'A', color: 3 },
				{ id: 'a' },
				'x',
				{ name: 'no id' },
				{ id: 'b' }
			])
		).toEqual([
			{ id: 'a', name: 'A', color: 3 },
			{ id: 'b', name: 'b', color: 0 }
		]);
		expect(parseCategories(null)).toBeNull();
	});
	test('a new device gets the defaults', () => {
		const out = migrateCategories({
			cats: null,
			log: null,
			active: null,
			presets: null,
			form: null,
			done: { v2: false, v3: false, v4: false, v5: false, lunch: false }
		});
		expect(out.cats.map((c) => c.id).sort()).toEqual(DEFAULT_CATEGORIES.map((c) => c.id).sort());
		expect(out.done).toEqual(allDone);
	});
	test('V2: Focus and General become Custom everywhere they are named', () => {
		const out = migrateCategories({
			cats: [
				{ id: 'focus', name: 'Focus', color: 1 },
				{ id: 'general', name: 'General', color: 2 },
				{ id: 'break', name: 'Break', color: 2 }
			],
			log: [{ id: 'e', start: T0, cat: 'focus' }],
			active: [{ id: 'e', cat: 'general' }],
			presets: [{ cat: 'break' }],
			form: { cat: 'focus', tM: '5' },
			done: { ...allDone, v2: false }
		});
		expect(out.cats.map((c) => c.id)).toEqual(['custom', 'break', 'random']);
		expect(out.log).toEqual([{ id: 'e', start: T0, cat: 'custom' }]);
		expect(out.active).toEqual([{ id: 'e', cat: 'custom' }]);
		expect(out.presets).toEqual([{ cat: 'break' }]);
		expect(out.form).toEqual({ cat: 'custom', tM: '5' });
	});
	test('each later step adds its categories once: deleted ones stay deleted after', () => {
		const out = migrateCategories({
			cats: [{ id: 'custom', name: 'Custom', color: 0 }],
			log: null,
			active: null,
			presets: null,
			form: null,
			done: { ...allDone, v4: false }
		});
		expect(out.cats.map((c) => c.id)).toEqual(['custom', 'reading', 'random']);
	});
	test('a deleted category reads as Custom; colours come from the palette by index', () => {
		const cats = [
			{ id: 'custom', name: 'Custom', color: 0 },
			{ id: 'x', name: 'X', color: 11 }
		];
		expect(categoryById(cats, 'gone').id).toBe('custom');
		expect(categoryColor(cats, 'x')).toBe(CATEGORY_COLORS[11 % CATEGORY_COLORS.length]);
	});
});

test('a new id: the time in base 36, then five random letters', () => {
	expect(newId(T0, () => 0.5)).toBe(`${T0.toString(36)}iiiii`);
});
