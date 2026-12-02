import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { CallWonOutcome } from '#lib/components/coin/index.js';

const NOW = new Date(2026, 11, 2, 12, 0, 0).getTime();

async function load() {
	const actions = await import('#lib/components/coin/actions.js');
	const { coin } = await import('#lib/components/coin/coin.svelte.js');
	return { ...actions, coin };
}

/** a `random` that answers these values in turn, then 0 */
const seq =
	(...values: number[]) =>
	(): number =>
		values.shift() ?? 0;
const HEADS = 0.1;
const TAILS = 0.9;

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
	vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

test('a flip lands after its animation and is counted then', async () => {
	const { coin, flip } = await load();
	const won = vi.fn<() => CallWonOutcome>();
	const landed = flip(won, false, seq(HEADS));
	expect(coin.busy).toBe(true);
	expect(coin.result).toEqual({ kind: 'busy' });
	expect(coin.coin.h).toBe(0);
	await vi.advanceTimersByTimeAsync(1650);
	expect(await landed).toBe('H');
	expect(coin.coin.h).toBe(1);
	expect(coin.coin.log).toEqual([{ r: 'H', t: NOW + 1650 }]);
	expect(coin.result).toEqual({ kind: 'side', side: 'H' });
	expect(coin.busy).toBe(false);
	expect(won).not.toHaveBeenCalled();
});

test('a second flip while one is in the air does nothing', async () => {
	const { flip } = await load();
	const first = flip(() => 'busy', false, seq(HEADS));
	expect(await flip(() => 'busy', false, seq(TAILS))).toBeNull();
	await vi.advanceTimersByTimeAsync(1650);
	await first;
});

test('with reduced motion a flip lands almost at once', async () => {
	vi.stubGlobal('matchMedia', (query: string) =>
		Object.assign(new EventTarget(), { matches: query.includes('reduce') })
	);
	const { coin, flip } = await load();
	void flip(() => 'busy', false, seq(TAILS));
	await vi.advanceTimersByTimeAsync(50);
	expect(coin.coin.t).toBe(1);
});

test('the call coming up asks the timer; "started" marks that flip in the history', async () => {
	const { coin, flip } = await load();
	coin.setCall('H');
	const won = vi.fn<() => CallWonOutcome>(() => 'started');
	void flip(won, false, seq(HEADS));
	await vi.advanceTimersByTimeAsync(1650);
	expect(won).toHaveBeenCalledOnce();
	expect(coin.outcome).toEqual({ kind: 'won', outcome: 'started' });
	expect(coin.coin.log.at(-1)).toEqual({ r: 'H', t: NOW + 1650, timer: true });
});

test('"ready" or "busy" from the timer is shown, and the flip is not marked', async () => {
	const { coin, flip } = await load();
	coin.setCall('T');
	void flip(() => 'ready', false, seq(TAILS));
	await vi.advanceTimersByTimeAsync(1650);
	expect(coin.outcome).toEqual({ kind: 'won', outcome: 'ready' });
	expect(coin.coin.log.at(-1)?.timer).toBeUndefined();
});

test('a miss says so and does not ask the timer', async () => {
	const { coin, flip } = await load();
	coin.setCall('T');
	const won = vi.fn<() => CallWonOutcome>();
	void flip(won, false, seq(HEADS));
	await vi.advanceTimersByTimeAsync(1650);
	expect(won).not.toHaveBeenCalled();
	expect(coin.outcome).toEqual({ kind: 'missSide', result: { kind: 'side', side: 'H' } });
});

test('best of 3 flips until a side has two, shows the score, then checks the call once', async () => {
	const { bestOfThree, coin } = await load();
	coin.setCall('T');
	const won = vi.fn<() => CallWonOutcome>(() => 'started');
	// each flip draws its side, then its spin count
	const done = bestOfThree(won, seq(HEADS, 0, TAILS, 0, TAILS, 0));
	expect(coin.bestOfRunning).toBe(true);
	await vi.advanceTimersByTimeAsync(1650);
	expect(coin.result).toEqual({ kind: 'score', h: 1, t: 0 });
	await vi.advanceTimersByTimeAsync(500 + 1650);
	expect(coin.result).toEqual({ kind: 'score', h: 1, t: 1 });
	await vi.advanceTimersByTimeAsync(500 + 1650 + 500);
	expect(await done).toBe('T');
	expect(coin.result).toEqual({ kind: 'wins', side: 'T', won: 2, lost: 1 });
	expect(won).toHaveBeenCalledOnce();
	expect(coin.coin.t).toBe(2);
	expect(coin.coin.log.map((flip) => flip.timer)).toEqual([undefined, undefined, true]);
	expect(coin.bestOfRunning).toBe(false);
});

test('a lost best of 3 names the score in the miss', async () => {
	const { bestOfThree, coin } = await load();
	coin.setCall('H');
	const done = bestOfThree(() => 'started', seq(TAILS, 0, TAILS, 0));
	await vi.advanceTimersByTimeAsync(2 * (1650 + 500));
	await done;
	expect(coin.outcome).toEqual({
		kind: 'missSide',
		result: { kind: 'wins', side: 'T', won: 2, lost: 0 }
	});
});

test('a roll spins, lands on its number and is saved with the die', async () => {
	const { coin, roll } = await load();
	coin.setSides(6);
	const done = roll(() => 'busy', seq(0.5, 0));
	await vi.advanceTimersByTimeAsync(140);
	expect(coin.dieFace).not.toBe(6);
	await vi.advanceTimersByTimeAsync(1300);
	expect(await done).toBe(4);
	expect(coin.dieFace).toBe(4);
	expect(coin.result).toEqual({ kind: 'rolled', n: 4 });
	expect(coin.dice.log).toEqual([{ d: 6, n: 4, t: NOW + 1300 }]);
});

test('rolling the user number asks the timer and marks the roll', async () => {
	const { coin, roll } = await load();
	coin.setSides(6);
	coin.setPick(4);
	void roll(() => 'started', seq(0.5));
	await vi.advanceTimersByTimeAsync(1300);
	expect(coin.dieHit).toBe(true);
	expect(coin.outcome).toEqual({ kind: 'won', outcome: 'started' });
	expect(coin.dice.log).toEqual([{ d: 6, n: 4, t: NOW + 1300, hit: true, timer: true }]);
});

test('another number says which, and no number set says nothing', async () => {
	const { coin, roll } = await load();
	coin.setSides(6);
	coin.setPick(5);
	void roll(() => 'started', seq(0));
	await vi.advanceTimersByTimeAsync(1300);
	expect(coin.outcome).toEqual({ kind: 'missNumber', n: 1, pick: 5 });
	coin.setPick(0);
	void roll(() => 'started', seq(0));
	await vi.advanceTimersByTimeAsync(1300);
	expect(coin.outcome).toBeNull();
});

test('flipOrRoll and Space throw whichever is in use, but not while typing', async () => {
	const { coin, spaceKey } = await load();
	const space = (target: EventTarget) => {
		const event = new KeyboardEvent('keydown', { code: 'Space', key: ' ', cancelable: true });
		Object.defineProperty(event, 'target', { value: target });
		return { taken: spaceKey(event, () => 'busy'), event };
	};
	const field = document.createElement('input');
	expect(space(field).taken).toBe(false);
	const { taken, event } = space(document.body);
	expect(taken).toBe(true);
	expect(event.defaultPrevented).toBe(true);
	await vi.advanceTimersByTimeAsync(1650);
	expect(coin.coin.h + coin.coin.t).toBe(1);
	coin.setSides(4);
	space(document.body);
	await vi.advanceTimersByTimeAsync(1300);
	expect(coin.dice.log).toHaveLength(1);
});

test('a sound file over 3 MB is refused with a reason', async () => {
	const { coin, pickSound } = await load();
	await pickSound(new File([new Uint8Array(3 * 1024 * 1024 + 1)], 'long.mp3'));
	expect(coin.soundError).toBe('tooBig');
	expect(localStorage.getItem('ff.sound')).toBeNull();
});

test('a picked sound file is kept as a data URL with its name', async () => {
	vi.useRealTimers();
	const { coin, pickSound, useDefaultSound } = await load();
	await pickSound(new File(['abc'], 'clink.mp3', { type: 'audio/mpeg' }));
	expect(coin.sound).toMatch(/^data:audio\/mpeg;base64,/);
	expect(localStorage.getItem('ff.soundName')).toBe('clink.mp3');
	useDefaultSound();
	expect(coin.sound).toBe('');
});
