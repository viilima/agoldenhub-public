// What the coin and dice controls do: a flip, a roll, a best of 3, the user's call coming up, and the flip sound.
// `random` (0 ≤ x < 1) can be passed in, so tests choose the result.
import { sleep } from '@agoldenhub/types';
import { type CallWonOutcome, type Result, coin } from './coin.svelte.js';
import {
	bestOfStep,
	bestOfWinner,
	coinTurn,
	dieTurn,
	flickerNumber,
	flipSide,
	rollNumber
} from './model.js';
import {
	BEST_OF_PAUSE_MS,
	CALM_MS,
	DIE_FLICKER_MS,
	FLIP_MS,
	ROLL_MS,
	SOUND_MAX_BYTES
} from './presets.js';
import type { DieRoll, Side } from './saved.js';
import { audio, loadSound, playFlipSound, readAsDataUrl } from './sound.js';

/** the user's call came up: the random timer (App.svelte) starts, gets ready, or is busy */
export type OnCallWon = () => CallWonOutcome;

/** a fair random number from the system's secure source, as the earlier app drew it */
export function rand(): number {
	const value = new Uint32Array(1);
	crypto.getRandomValues(value);
	return (value[0] ?? 0) / 4294967296;
}

/** the user asked the system for less motion: flips and rolls land almost at once */
function calm(): boolean {
	return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** tells the timer the call came up and shows its answer; true when that started the timer */
function callWon(oncallwon: OnCallWon): boolean {
	const outcome = oncallwon();
	coin.outcome = { kind: 'won', outcome };
	return outcome === 'started';
}

/** after a coin result (one flip, or a best of 3 with its score line): checks the call */
function checkCall(side: Side, result: Result, oncallwon: OnCallWon): void {
	if (!coin.call) return;
	if (side === coin.call) {
		if (callWon(oncallwon)) coin.markFlipTimer();
	} else coin.outcome = { kind: 'missSide', result };
}

/**
 * Flips the coin: it turns for FLIP_MS, then the side is counted and saved. `quiet` (a best of 3) leaves the call
 * to the end. Resolves with the side, or null when something was already in the air.
 */
export async function flip(
	oncallwon: OnCallWon,
	quiet = false,
	random: () => number = rand
): Promise<Side | null> {
	if (coin.busy) return null;
	coin.busy = true;
	const side = flipSide(random);
	coin.coinTurn = coinTurn(coin.coinTurn, side, random);
	coin.result = { kind: 'busy' };
	playFlipSound(coin.sound);
	await sleep(calm() ? CALM_MS : FLIP_MS);
	coin.addFlip(side, Date.now());
	coin.result = { kind: 'side', side };
	coin.busy = false;
	if (!quiet) checkCall(side, coin.result, oncallwon);
	return side;
}

/** Rolls the die in use: it spins for ROLL_MS showing other numbers, then lands. Null when it could not roll. */
export async function roll(
	oncallwon: OnCallWon,
	random: () => number = rand
): Promise<number | null> {
	const sides = coin.dice.sides;
	if (coin.busy || sides === 2) return null;
	coin.busy = true;
	const n = rollNumber(random, sides);
	const reduced = calm();
	coin.dieTurn = dieTurn(coin.dieTurn, random);
	coin.dieHit = false;
	coin.result = { kind: 'busy' };
	playFlipSound(coin.sound);
	const flicker = reduced
		? undefined
		: setInterval(() => {
				coin.dieFace = flickerNumber(random, sides, coin.dieFace);
			}, DIE_FLICKER_MS);
	await sleep(reduced ? CALM_MS : ROLL_MS);
	clearInterval(flicker);
	coin.dieFace = n;
	const pick = coin.pick;
	const entry: DieRoll = { d: sides, n, t: Date.now() };
	if (pick === n) entry.hit = true;
	coin.result = { kind: 'rolled', n };
	coin.busy = false;
	if (pick) {
		if (pick === n) {
			coin.dieHit = true;
			if (callWon(oncallwon)) entry.timer = true;
		} else coin.outcome = { kind: 'missNumber', n, pick };
	}
	coin.addRoll(entry);
	return n;
}

/** flips until one side has come up twice, showing the score as it goes; then checks the call against the winner */
export async function bestOfThree(
	oncallwon: OnCallWon,
	random: () => number = rand
): Promise<Side | null> {
	if (coin.busy || coin.bestOfRunning || coin.isDice) return null;
	coin.bestOfRunning = true;
	try {
		let score = { h: 0, t: 0 };
		let winner = bestOfWinner(score);
		while (!winner) {
			const side = await flip(oncallwon, true, random);
			if (!side) return null;
			score = bestOfStep(score, side);
			coin.result = { kind: 'score', ...score };
			await sleep(BEST_OF_PAUSE_MS);
			winner = bestOfWinner(score);
		}
		const won = winner === 'H' ? score.h : score.t;
		const lost = winner === 'H' ? score.t : score.h;
		coin.result = { kind: 'wins', side: winner, won, lost };
		checkCall(winner, coin.result, oncallwon);
		return winner;
	} finally {
		coin.bestOfRunning = false;
	}
}

/** the Flip / Roll button: whichever is in use */
export function flipOrRoll(oncallwon: OnCallWon): Promise<unknown> {
	return coin.isDice ? roll(oncallwon) : flip(oncallwon);
}

/** a field where Space types a space */
function isTyping(target: EventTarget | null): boolean {
	return (
		target instanceof HTMLElement &&
		(target.isContentEditable || target.matches('input, select, textarea'))
	);
}

/**
 * Space flips or rolls (the earlier app's shortcut), unless the user is typing in a field. For the page's keydown
 * listener while the coin page shows; true when it took the key.
 */
export function spaceKey(event: KeyboardEvent, oncallwon: OnCallWon): boolean {
	if (event.code !== 'Space' || event.ctrlKey || event.metaKey || event.altKey) return false;
	if (isTyping(event.target)) return false;
	event.preventDefault();
	if (!event.repeat) void flipOrRoll(oncallwon);
	return true;
}

/** "Reset stats" */
export function resetStats(): void {
	coin.resetStats(Date.now());
}

/** wakes the audio and decodes the flip sound on the first touch, so the first flip sounds at once */
export function prepareSound(): void {
	if (audio()) void loadSound(coin.sound);
}

/** a sound file the user picked: kept (≤ SOUND_MAX_BYTES) as a data URL, then decoded */
export async function pickSound(file: File): Promise<void> {
	if (file.size > SOUND_MAX_BYTES) {
		coin.soundError = 'tooBig';
		return;
	}
	let dataUrl: string;
	try {
		dataUrl = await readAsDataUrl(file);
	} catch {
		coin.soundError = 'notSaved';
		return;
	}
	if (coin.setSound(dataUrl, file.name)) prepareSound();
}

export function useDefaultSound(): void {
	coin.resetSound();
}
