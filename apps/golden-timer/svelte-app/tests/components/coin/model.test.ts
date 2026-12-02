import { describe, expect, test } from 'vitest';
import {
	type AgoWords,
	addFlip,
	addRoll,
	agoText,
	bestOfStep,
	bestOfWinner,
	clearDie,
	clockText,
	coinTurn,
	diceStats,
	dieTurn,
	entryKey,
	flickerNumber,
	flipSide,
	lastRoll,
	markFlipTimer,
	pickFor,
	randomIndex,
	recentLog,
	resetCoin,
	rollNumber,
	setPick,
	streak
} from '#lib/components/coin/model.js';
import type { CoinSave, DiceSave } from '#lib/components/coin/saved.js';

const words: AgoWords = {
	now: 'just now',
	seconds: (s) => `${s} s ago`,
	minutes: (m) => `${m} min ago`,
	hours: (h, m) => `${h} h ${m} min ago`,
	days: (d) => (d === 1 ? '1 day ago' : `${d} days ago`)
};

describe('randomness', () => {
	test('randomIndex stays below the count even for a random of almost 1', () => {
		expect(randomIndex(() => 0, 6)).toBe(0);
		expect(randomIndex(() => 0.9999999, 6)).toBe(5);
	});

	test('flipSide: below one half is heads, else tails', () => {
		expect(flipSide(() => 0.49)).toBe('H');
		expect(flipSide(() => 0.5)).toBe('T');
	});

	test('rollNumber gives 1 to sides', () => {
		expect(rollNumber(() => 0, 20)).toBe(1);
		expect(rollNumber(() => 0.99, 20)).toBe(20);
	});

	test('flickerNumber never shows the number already showing', () => {
		for (let i = 0; i < 6; i++) {
			const r = i / 6;
			expect(flickerNumber(() => r, 6, 3)).not.toBe(3);
		}
		expect(flickerNumber(() => 0.99, 6, 6)).toBe(5);
	});
});

describe('turns', () => {
	test('the coin turns at least six whole times and lands on the face that came up', () => {
		const heads = coinTurn(0, 'H', () => 0);
		expect(heads).toBe(6 * 360);
		const tails = coinTurn(heads, 'T', () => 0.99);
		expect(tails - heads).toBeGreaterThanOrEqual(9 * 360);
		expect(tails % 360).toBe(180);
		expect(coinTurn(tails, 'H', () => 0) % 360).toBe(0);
	});

	test('the die turns two to four whole times', () => {
		expect(dieTurn(0, () => 0)).toBe(720);
		expect(dieTurn(720, () => 0.99)).toBe(720 + 1440);
	});
});

describe('coin stats', () => {
	const empty: CoinSave = { h: 0, t: 0, hist: [], log: [] };

	test('a flip counts its side, in the totals, this device, the streak and the log', () => {
		const coin = addFlip(empty, 'H', 1000);
		expect(coin).toEqual({
			h: 1,
			t: 0,
			own: { h: 1, t: 0 },
			hist: ['H'],
			log: [{ r: 'H', t: 1000 }]
		});
	});

	test('an older save without own starts it from the totals', () => {
		const coin = addFlip({ h: 4, t: 2, hist: [], log: [] }, 'T', 1);
		expect(coin.own).toEqual({ h: 4, t: 3 });
	});

	test('fields the feature does not change stay', () => {
		expect(addFlip({ ...empty, resetAt: 5 }, 'T', 1).resetAt).toBe(5);
	});

	test('the streak keeps 200 results and the log 50', () => {
		let coin = empty;
		for (let i = 0; i < 210; i++) coin = addFlip(coin, i % 2 ? 'T' : 'H', i);
		expect(coin.hist).toHaveLength(200);
		expect(coin.log).toHaveLength(50);
		expect(coin.log.at(-1)?.t).toBe(209);
	});

	test('markFlipTimer marks only the newest flip; nothing to mark leaves it as it is', () => {
		const coin = markFlipTimer(addFlip(addFlip(empty, 'H', 1), 'T', 2));
		expect(coin.log).toEqual([
			{ r: 'H', t: 1 },
			{ r: 'T', t: 2, timer: true }
		]);
		expect(markFlipTimer(empty)).toBe(empty);
	});

	test('resetCoin starts over and says when', () => {
		expect(resetCoin(77)).toEqual({
			h: 0,
			t: 0,
			hist: [],
			log: [],
			own: { h: 0, t: 0 },
			resetAt: 77
		});
	});

	test('streak counts the newest side in a row', () => {
		expect(streak([])).toBeNull();
		expect(streak(['T'])).toEqual({ side: 'T', count: 1 });
		expect(streak(['T', 'H', 'H', 'H'])).toEqual({ side: 'H', count: 3 });
	});
});

describe('best of 3', () => {
	test('the first side to two wins', () => {
		let score = { h: 0, t: 0 };
		score = bestOfStep(score, 'H');
		expect(bestOfWinner(score)).toBeNull();
		score = bestOfStep(score, 'T');
		expect(score).toEqual({ h: 1, t: 1 });
		expect(bestOfWinner(score)).toBeNull();
		expect(bestOfWinner(bestOfStep(score, 'T'))).toBe('T');
		expect(bestOfWinner({ h: 2, t: 0 })).toBe('H');
	});
});

describe('dice', () => {
	const dice: DiceSave = {
		sides: 6,
		picks: { '6': 5, '20': 25 },
		log: [
			{ d: 6, n: 5, t: 1 },
			{ d: 6, n: 2, t: 2 },
			{ d: 20, n: 13, t: 3 },
			{ d: 6, n: 5, t: 4 }
		]
	};

	test('pickFor: the number for the die in use, 0 when off, out of range, or the coin', () => {
		expect(pickFor(dice)).toBe(5);
		expect(pickFor({ ...dice, sides: 20 })).toBe(0);
		expect(pickFor({ ...dice, sides: 8 })).toBe(0);
		expect(pickFor({ ...dice, sides: 2 })).toBe(0);
	});

	test('setPick sets the number for the die in use only', () => {
		expect(setPick(dice, 3).picks).toEqual({ '6': 3, '20': 25 });
	});

	test('diceStats: rolls, hits on the number and the average of the die in use', () => {
		expect(diceStats(dice, 5)).toEqual({ rolls: 3, hits: 2, average: 4 });
		expect(diceStats(dice, 0).hits).toBeNull();
		expect(diceStats({ ...dice, sides: 8 }, 0)).toEqual({ rolls: 0, hits: null, average: null });
	});

	test('addRoll keeps 200 rolls', () => {
		let next = dice;
		for (let i = 0; i < 205; i++) next = addRoll(next, { d: 6, n: 1, t: 10 + i });
		expect(next.log).toHaveLength(200);
		expect(next.log.at(-1)?.t).toBe(214);
	});

	test('clearDie forgets only the die in use', () => {
		expect(clearDie(dice).log).toEqual([{ d: 20, n: 13, t: 3 }]);
	});

	test('lastRoll is the newest roll of the die in use', () => {
		expect(lastRoll(dice)?.t).toBe(4);
		expect(lastRoll({ ...dice, sides: 8 })).toBeUndefined();
	});
});

describe('history', () => {
	test('recentLog mixes flips and rolls, newest first, at most the count', () => {
		const log = recentLog(
			[
				{ r: 'H', t: 1 },
				{ r: 'T', t: 5 }
			],
			[
				{ d: 6, n: 3, t: 3 },
				{ d: 6, n: 4, t: 7 }
			],
			3
		);
		expect(log.map((entry) => entry.t)).toEqual([7, 5, 3]);
	});

	test('entryKey tells flips and rolls at the same time apart', () => {
		expect(entryKey({ r: 'H', t: 1 })).not.toBe(entryKey({ d: 6, n: 1, t: 1 }));
	});

	test('agoText: just now, seconds, minutes, hours and minutes, days', () => {
		const now = 10_000_000_000;
		expect(agoText(now - 9_000, now, words)).toBe('just now');
		expect(agoText(now + 5_000, now, words)).toBe('just now');
		expect(agoText(now - 12_000, now, words)).toBe('12 s ago');
		expect(agoText(now - 5 * 60_000, now, words)).toBe('5 min ago');
		expect(agoText(now - (2 * 60 + 3) * 60_000, now, words)).toBe('2 h 3 min ago');
		expect(agoText(now - 24 * 3_600_000, now, words)).toBe('1 day ago');
		expect(agoText(now - 3 * 24 * 3_600_000, now, words)).toBe('3 days ago');
	});

	test('clockText: the time today, the date too on another day', () => {
		const now = new Date(2026, 11, 2, 15, 0, 0).getTime();
		const today = new Date(2026, 11, 2, 9, 5, 7).getTime();
		const before = new Date(2026, 10, 28, 9, 5, 7).getTime();
		expect(clockText(today, now, 'en-US')).toBe('9:05:07 AM');
		expect(clockText(before, now, 'en-US')).toBe('Nov 28, 9:05:07 AM');
	});
});
