import { describe, expect, test } from 'vitest';
import {
	histColumns,
	histLayout,
	histStep,
	histSummary,
	pieFrom,
	pieSlices
} from '#lib/components/log/charts.js';
import { dec, entry, HOUR, MIN, NOW } from './fixtures.js';

describe('pie', () => {
	test('the period starts today, on Monday or never', () => {
		expect(pieFrom('day', 10, 5)).toBe(10);
		expect(pieFrom('week', 10, 5)).toBe(5);
		expect(pieFrom('life', 10, 5)).toBe(0);
	});

	test('time and runs per category since the start, biggest first, running timers so far', () => {
		const slices = pieSlices(
			[
				entry({ id: 'a', cat: 'break', ran: 10 * MIN }),
				entry({ id: 'b', cat: 'lunch', ran: 20 * MIN }),
				entry({ id: 'c', cat: 'break', ran: 5 * MIN }),
				entry({
					id: 'd',
					cat: 'lunch',
					status: 'running',
					ran: null,
					end: null,
					start: NOW - 5 * MIN
				}),
				entry({ id: 'e', cat: 'reading', ran: HOUR, start: dec(1, 9) }),
				entry({ id: 'f', cat: 'random', status: 'cancelled', ran: 0 })
			],
			[],
			dec(2, 0),
			NOW
		);
		expect(slices.map((s) => [s.cat, s.ms, s.runs])).toEqual([
			['lunch', 25 * MIN, 2],
			['break', 15 * MIN, 2]
		]);
		expect(slices[0]?.share).toBeCloseTo(0.625);
		expect(slices[0]?.path).toMatch(/^M0 0L0\.0000 -1\.0000A1 1 0 1 1 /);
		expect(slices[1]?.path).toMatch(/A1 1 0 0 1 0\.0000 -1\.0000Z$/);
	});

	test('one category alone is the whole circle', () => {
		const [slice] = pieSlices([entry({ id: 'a' })], [], 0, NOW);
		expect(slice).toMatchObject({ share: 1, path: null });
	});

	test('the category filter counts', () => {
		const list = [entry({ id: 'a', cat: 'break' }), entry({ id: 'b', cat: 'lunch' })];
		expect(pieSlices(list, ['lunch'], 0, NOW).map((s) => s.cat)).toEqual(['lunch']);
	});

	test('nothing timed is no slice', () => {
		expect(pieSlices([], [], 0, NOW)).toEqual([]);
	});
});

describe('bars', () => {
	const log = [
		entry({ id: 'a', cat: 'break', start: dec(2, 9), ran: 10 * MIN }),
		entry({ id: 'b', cat: 'lunch', start: dec(2, 11), ran: 30 * MIN }),
		entry({ id: 'c', cat: 'break', start: dec(26, 9) - 30 * 86_400_000, ran: 20 * MIN }),
		entry({ id: 'd', cat: 'break', start: dec(1, 9) - 7 * 86_400_000, ran: 20 * MIN })
	];

	test('the last 7 days end today, each with its time per category, biggest first', () => {
		const cols = histColumns(log, [], 7, NOW);
		expect(cols).toHaveLength(7);
		expect(cols[0]?.day).toBe(new Date(2026, 10, 26).getTime());
		expect(cols[6]?.day).toBe(dec(2, 0));
		expect(cols[6]?.parts).toEqual([
			{ cat: 'lunch', ms: 30 * MIN },
			{ cat: 'break', ms: 10 * MIN }
		]);
		expect(cols[0]?.total).toBe(20 * MIN);
		expect(cols.reduce((a, c) => a + c.total, 0)).toBe(60 * MIN);
	});

	test('30 days reach further back', () => {
		const cols = histColumns(log, [], 30, NOW);
		expect(cols.reduce((a, c) => a + c.total, 0)).toBe(80 * MIN);
	});

	test('gridlines step by 15 min, 1 h, 2 h or 4 h', () => {
		expect(histStep(HOUR)).toBe(15 * MIN);
		expect(histStep(3 * HOUR)).toBe(HOUR);
		expect(histStep(10 * HOUR)).toBe(2 * HOUR);
		expect(histStep(20 * HOUR)).toBe(4 * HOUR);
	});

	test('the bars stack per day, every day labelled with 7 days', () => {
		const layout = histLayout(histColumns(log, [], 7, NOW), 700);
		expect(layout?.bars.map((b) => b.cat)).toEqual(['break', 'lunch', 'break']);
		expect(layout?.grid.map((g) => g.ms)).toEqual([15 * MIN, 30 * MIN, 45 * MIN]);
		expect(layout?.labels).toHaveLength(7);
		// on today, the smaller break sits on top of lunch
		const [lunch, onTop] = layout?.bars.slice(1) ?? [];
		expect((onTop?.y ?? 0) + (onTop?.h ?? 0)).toBeCloseTo(lunch?.y ?? -1);
	});

	test('with 30 days every fifth day and the last are labelled', () => {
		expect(histLayout(histColumns(log, [], 30, NOW), 600)?.labels).toHaveLength(7);
	});

	test('no time is no chart', () => {
		expect(histLayout(histColumns([], [], 7, NOW), 600)).toBeNull();
	});

	test('the summary: total, average a day to the minute (at least one), days with time', () => {
		expect(histSummary(histColumns(log, [], 7, NOW))).toEqual({
			total: 60 * MIN,
			average: 9 * MIN,
			active: 2,
			days: 7
		});
		expect(histSummary(histColumns([entry({ id: 'x', ran: 1000 })], [], 7, NOW)).average).toBe(MIN);
	});
});
