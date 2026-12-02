import { beforeEach, expect, test, vi } from 'vitest';

const load = async () => (await import('#lib/components/coin/coin.svelte.js')).coin;
const saved = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? 'null');

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});

test('with nothing saved: the coin, no call, no stats, the built-in sound, "Heads"', async () => {
	const coin = await load();
	expect(coin.isDice).toBe(false);
	expect(coin.call).toBe('');
	expect(coin.coin).toEqual({ h: 0, t: 0, hist: [], log: [] });
	expect(coin.streak).toBeNull();
	expect(coin.sound).toBe('');
	expect(coin.result).toEqual({ kind: 'side', side: 'H' });
	expect(coin.coinTurn % 360).toBe(0);
	expect(coin.recent).toEqual([]);
});

test('opens with what the earlier app saved', async () => {
	localStorage.setItem('ff.coin', JSON.stringify({ h: 2, t: 1, hist: ['H', 'T', 'T'] }));
	localStorage.setItem('ff.call', '"T"');
	localStorage.setItem('ff.sound', 'data:audio/wav;base64,AAAA');
	localStorage.setItem('ff.soundName', 'ding.wav');
	const coin = await load();
	expect(coin.call).toBe('T');
	expect(coin.streak).toEqual({ side: 'T', count: 2 });
	expect(coin.result).toEqual({ kind: 'side', side: 'T' });
	expect(coin.coinTurn % 360).toBe(180);
	expect(coin.sound).toBe('data:audio/wav;base64,AAAA');
	expect(coin.soundName).toBe('ding.wav');
});

test('opens on the die last used, showing its last roll', async () => {
	localStorage.setItem(
		'ff.dice',
		JSON.stringify({ sides: 6, picks: { '6': 4 }, log: [{ d: 6, n: 4, t: 1, hit: true }] })
	);
	const coin = await load();
	expect(coin.isDice).toBe(true);
	expect(coin.pick).toBe(4);
	expect(coin.dieFace).toBe(4);
	expect(coin.result).toEqual({ kind: 'rolled', n: 4 });
	expect(coin.diceStats).toEqual({ rolls: 1, hits: 1, average: 4 });
});

test('a flip is saved in the earlier shape, keeping fields this version does not know', async () => {
	localStorage.setItem(
		'ff.coin',
		JSON.stringify({ h: 1, t: 0, hist: ['H'], resetAt: 5, sync: { a: 1 } })
	);
	const coin = await load();
	coin.addFlip('T', 1000);
	coin.markFlipTimer();
	expect(saved('ff.coin')).toEqual({
		h: 1,
		t: 1,
		hist: ['H', 'T'],
		log: [{ r: 'T', t: 1000, timer: true }],
		own: { h: 1, t: 1 },
		resetAt: 5,
		sync: { a: 1 }
	});
});

test('the call is saved as JSON and clears the last hint', async () => {
	const coin = await load();
	coin.outcome = { kind: 'won', outcome: 'started' };
	coin.setCall('H');
	expect(localStorage.getItem('ff.call')).toBe('"H"');
	expect(coin.outcome).toBeNull();
});

test('switching to a die and back shows each one idle, and is saved', async () => {
	const coin = await load();
	coin.setSides(8);
	expect(coin.isDice).toBe(true);
	expect(coin.dieFace).toBe(8);
	expect(coin.result).toEqual({ kind: 'die', sides: 8 });
	expect(saved('ff.dice')).toEqual({ sides: 8, picks: {}, log: [] });
	coin.setSides(2);
	expect(coin.result).toEqual({ kind: 'side', side: 'H' });
});

test('the die stays while something is in the air', async () => {
	const coin = await load();
	coin.busy = true;
	coin.setSides(6);
	expect(coin.dice.sides).toBe(2);
});

test('the number is kept per die size', async () => {
	const coin = await load();
	coin.setSides(6);
	coin.setPick(3);
	coin.setSides(20);
	expect(coin.pick).toBe(0);
	coin.setPick(17);
	coin.setSides(6);
	expect(coin.pick).toBe(3);
	expect(saved('ff.dice')).toMatchObject({ picks: { '6': 3, '20': 17 } });
});

test('reset with the coin starts the coin stats over and leaves the rolls', async () => {
	const coin = await load();
	coin.addFlip('H', 1);
	coin.setSides(6);
	coin.addRoll({ d: 6, n: 2, t: 2 });
	coin.setSides(2);
	coin.resetStats(99);
	expect(coin.coin).toEqual({ h: 0, t: 0, hist: [], log: [], own: { h: 0, t: 0 }, resetAt: 99 });
	expect(coin.dice.log).toHaveLength(1);
	expect(coin.result).toEqual({ kind: 'cleared' });
});

test('reset with a die forgets only that die size', async () => {
	const coin = await load();
	coin.addFlip('H', 1);
	coin.setSides(6);
	coin.addRoll({ d: 6, n: 2, t: 2 });
	coin.setSides(8);
	coin.addRoll({ d: 8, n: 5, t: 3 });
	coin.resetStats(99);
	expect(coin.dice.log).toEqual([{ d: 6, n: 2, t: 2 }]);
	expect(coin.coin.h).toBe(1);
});

test('the history mixes flips and rolls, newest first, ten at most', async () => {
	const coin = await load();
	for (let t = 1; t <= 8; t++) coin.addFlip('H', t * 10);
	// flips at 10…80, rolls at 15…45: the newest ten are 80, 70, 60, 50, 45…
	coin.setSides(4);
	for (let t = 1; t <= 4; t++) coin.addRoll({ d: 4, n: 1, t: t * 10 + 5 });
	expect(coin.recent).toHaveLength(10);
	expect(coin.recent[0]).toEqual({ r: 'H', t: 80 });
	expect(coin.recent[4]).toEqual({ d: 4, n: 1, t: 45 });
});

test('a picked sound is kept raw with its name; "Use default" removes both', async () => {
	const coin = await load();
	expect(coin.setSound('data:audio/mpeg;base64,AAAA', 'clink.mp3')).toBe(true);
	expect(localStorage.getItem('ff.sound')).toBe('data:audio/mpeg;base64,AAAA');
	expect(localStorage.getItem('ff.soundName')).toBe('clink.mp3');
	coin.resetSound();
	expect(localStorage.getItem('ff.sound')).toBeNull();
	expect(localStorage.getItem('ff.soundName')).toBeNull();
	expect(coin.sound).toBe('');
});

test('a sound that does not fit in storage is not kept and says so', async () => {
	const coin = await load();
	const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
		throw new DOMException('full', 'QuotaExceededError');
	});
	expect(coin.setSound('data:audio/mpeg;base64,AAAA', 'big.mp3')).toBe(false);
	setItem.mockRestore();
	expect(coin.sound).toBe('');
	expect(coin.soundError).toBe('notSaved');
});
