import { describe, expect, test } from 'vitest';
import {
	coinExtras,
	diceExtras,
	parseCall,
	parseCoin,
	parseDice,
	parseSound
} from '#lib/components/coin/saved.js';

/** what readJson gives for a stored string: the parsed JSON, or null when it is not JSON */
function stored(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		return null;
	}
}

describe('ff.coin', () => {
	test("today's shape comes back as it was", () => {
		const coin = {
			h: 3,
			t: 2,
			hist: ['H', 'T', 'H'],
			log: [
				{ r: 'H', t: 100 },
				{ r: 'T', t: 200, timer: true }
			],
			own: { h: 1, t: 1 },
			resetAt: 50
		};
		expect(parseCoin(stored(JSON.stringify(coin)))).toEqual(coin);
	});

	test('the older shape without log and own gets an empty log and no own', () => {
		expect(parseCoin(stored('{"h":7,"t":4,"hist":["T"]}'))).toEqual({
			h: 7,
			t: 4,
			hist: ['T'],
			log: []
		});
	});

	test('nothing stored, or text that is not JSON, is no flips', () => {
		const empty = { h: 0, t: 0, hist: [], log: [] };
		expect(parseCoin(null)).toEqual(empty);
		expect(parseCoin(stored('{h:1'))).toEqual(empty);
		expect(parseCoin(stored('"heads"'))).toEqual(empty);
		expect(parseCoin(stored('[1,2]'))).toEqual(empty);
	});

	test('wrong types are dropped one by one', () => {
		expect(
			parseCoin({
				h: '3',
				t: -2,
				hist: ['H', 'x', 3, 'T'],
				log: [{ r: 'H' }, { r: 'Q', t: 1 }, 'H', { r: 'T', t: 9, timer: 'yes' }],
				own: 'mine',
				resetAt: 'never'
			})
		).toEqual({ h: 0, t: 0, hist: ['H', 'T'], log: [{ r: 'T', t: 9 }] });
	});

	test('a longer history than the app keeps is cut to the newest', () => {
		const hist = Array.from({ length: 250 }, (_, i) => (i < 50 ? 'T' : 'H'));
		const log = Array.from({ length: 60 }, (_, i) => ({ r: 'H', t: i }));
		const coin = parseCoin({ h: 0, t: 0, hist, log });
		expect(coin.hist).toHaveLength(200);
		expect(coin.hist.every((side) => side === 'H')).toBe(true);
		expect(coin.log[0]?.t).toBe(10);
	});

	test('coinExtras keeps only the fields this version does not know', () => {
		expect(coinExtras({ h: 1, t: 2, hist: [], log: [], own: {}, resetAt: 1, sync: 'x' })).toEqual({
			sync: 'x'
		});
		expect(coinExtras(null)).toEqual({});
	});
});

describe('ff.dice', () => {
	test("today's shape comes back as it was", () => {
		const dice = {
			sides: 20,
			picks: { '6': 3, '20': 17 },
			log: [
				{ d: 6, n: 3, t: 1, hit: true, timer: true },
				{ d: 20, n: 1, t: 2 }
			]
		};
		expect(parseDice(stored(JSON.stringify(dice)))).toEqual(dice);
	});

	test('nothing stored, or text that is not JSON, is the coin with no picks or rolls', () => {
		const empty = { sides: 2, picks: {}, log: [] };
		expect(parseDice(null)).toEqual(empty);
		expect(parseDice(stored('sides=6'))).toEqual(empty);
		expect(parseDice(stored('6'))).toEqual(empty);
	});

	test('wrong types are dropped: an unknown die, picks for no die, rolls off the die', () => {
		expect(
			parseDice({
				sides: 7,
				picks: { '6': '4', '7': 2, '8': -1, '10': 2.5 },
				log: [
					{ d: 6, n: 7, t: 1 },
					{ d: 2, n: 1, t: 1 },
					{ d: 6, n: 2 },
					{ d: 6, n: 2, t: 5, hit: 1 }
				]
			})
		).toEqual({ sides: 2, picks: { '6': 4 }, log: [{ d: 6, n: 2, t: 5 }] });
		expect(parseDice({ sides: '12', picks: 'x', log: 'x' })).toEqual({
			sides: 12,
			picks: {},
			log: []
		});
	});

	test('diceExtras keeps only the fields this version does not know', () => {
		expect(diceExtras({ sides: 6, picks: {}, log: [], color: 'red' })).toEqual({ color: 'red' });
	});
});

describe('ff.call, ff.sound', () => {
	test('the call is heads, tails, or off for anything else', () => {
		expect(parseCall('H')).toBe('H');
		expect(parseCall('T')).toBe('T');
		expect(parseCall('')).toBe('');
		expect(parseCall(null)).toBe('');
		expect(parseCall('heads')).toBe('');
		expect(parseCall(1)).toBe('');
	});

	test('a sound is a data URL, anything else is the built-in one', () => {
		expect(parseSound('data:audio/mpeg;base64,AAAA')).toBe('data:audio/mpeg;base64,AAAA');
		expect(parseSound('https://example.com/a.mp3')).toBe('');
		expect(parseSound(null)).toBe('');
	});
});

describe('malformed parts fall back one by one', () => {
	test('a coin whose history and log are not lists keeps its counts', () => {
		expect(parseCoin({ h: 2, t: 1, hist: 'HT', log: { r: 'H', t: 1 } })).toEqual({
			h: 2,
			t: 1,
			hist: [],
			log: []
		});
	});

	test('a list as the coin, or as `own`, is not one', () => {
		expect(parseCoin([{ h: 1 }])).toEqual({ h: 0, t: 0, hist: [], log: [] });
		expect(parseCoin({ own: [1, 2] })).not.toHaveProperty('own');
	});

	test('rolls that are not objects, or name no die, are dropped', () => {
		expect(
			parseDice({
				sides: 6,
				log: ['x', null, [6, 1, 1], { d: 2, n: 1, t: 1 }, { d: 6, n: 1, t: 1 }]
			}).log
		).toEqual([{ d: 6, n: 1, t: 1 }]);
	});

	test('picks that are a list are none', () => {
		expect(parseDice({ picks: [3, 3] }).picks).toEqual({});
	});
});
