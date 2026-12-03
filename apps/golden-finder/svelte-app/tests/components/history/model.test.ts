import { expect, test } from 'vitest';
import { added, removed } from '#lib/components/history/model.js';
import type { HistoryEntry } from '#lib/components/history/saved.js';

const e = (at: number): HistoryEntry => ({ at, thumb: '', w: 1, h: 1, n: 0, best: null });

test('a new search goes first; past 25 the oldest goes', () => {
	const list = Array.from({ length: 25 }, (_, i) => e(25 - i));
	const next = added(list, e(26));
	expect([next[0]?.at, next.length, next.at(-1)?.at]).toEqual([26, 25, 2]);
});

test('the same search added again is kept once', () => {
	expect(added([e(1)], e(1))).toEqual([e(1)]);
});

test('removed takes one search off', () => {
	expect(removed([e(1), e(2)], 1)).toEqual([e(2)]);
});
