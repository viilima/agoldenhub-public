// The coin and dice feature's state: the stats and settings the earlier app saved (ff.coin, ff.dice, ff.call,
// ff.sound, ff.soundName), what the panel shows now, and the writes that keep storage in step. actions.ts runs the
// flips and rolls; this module only holds and saves.
import { read, readJson, remove, write, writeJson } from '@agoldenhub/page';
import {
	addFlip,
	addRoll,
	clearDie,
	diceStats,
	lastRoll,
	markFlipTimer,
	pickFor,
	recentLog,
	resetCoin,
	setPick,
	streak
} from './model.js';
import { COIN, LOG_SHOWN, type Sides } from './presets.js';
import {
	CALL_KEY,
	COIN_KEY,
	type Call,
	type CoinSave,
	DICE_KEY,
	type DiceSave,
	type DieRoll,
	SOUND_KEY,
	SOUND_NAME_KEY,
	type Side,
	coinExtras,
	diceExtras,
	emptyCoin,
	emptyDice,
	parseCall,
	parseCoin,
	parseDice,
	parseSound
} from './saved.js';

/** what the panel answers when the user's call comes up (the random timer decides) */
export type CallWonOutcome = 'started' | 'ready' | 'busy';

/** the big line under the coin or die */
export type Result =
	| { kind: 'side'; side: Side }
	| { kind: 'busy' }
	| { kind: 'score'; h: number; t: number }
	| { kind: 'wins'; side: Side; won: number; lost: number }
	| { kind: 'die'; sides: number }
	| { kind: 'rolled'; n: number }
	| { kind: 'cleared' };

/** the hint under the call after a result; null shows the idle hint */
export type Outcome =
	| { kind: 'won'; outcome: CallWonOutcome }
	| { kind: 'missSide'; result: Result }
	| { kind: 'missNumber'; n: number; pick: number };

/** a problem with the picked sound file */
export type SoundError = '' | 'tooBig' | 'notSaved';

class CoinState {
	coin = $state.raw<CoinSave>(emptyCoin());
	dice = $state.raw<DiceSave>(emptyDice());
	call = $state<Call>('');
	/** the user's flip sound (a data URL), '' for the built-in one */
	sound = $state('');
	soundName = $state('');
	soundError = $state<SoundError>('');

	/** a flip or roll is under way */
	busy = $state(false);
	/** a best of 3 is under way */
	bestOfRunning = $state(false);
	/** the coin's and the die's turn in degrees (CSS transforms) */
	coinTurn = $state(0);
	dieTurn = $state(0);
	/** the number the die shows */
	dieFace = $state(0);
	/** the die just landed on the user's number (a glow) */
	dieHit = $state(false);
	result = $state.raw<Result>({ kind: 'side', side: 'H' });
	outcome = $state.raw<Outcome | null>(null);

	/** what the stored values held that this version does not know, written back unchanged */
	#coinExtras: Record<string, unknown> = {};
	#diceExtras: Record<string, unknown> = {};

	readonly isDice = $derived(this.dice.sides !== COIN);
	/** the user's number for the die in use, 0 when off */
	readonly pick = $derived(pickFor(this.dice));
	readonly streak = $derived(streak(this.coin.hist));
	readonly diceStats = $derived(diceStats(this.dice, this.pick));
	readonly recent = $derived(recentLog(this.coin.log, this.dice.log, LOG_SHOWN));

	constructor() {
		this.load();
	}

	/** reads everything saved (again: tests, or storage changed under the page) and shows it idle */
	load(): void {
		const storedCoin = readJson(COIN_KEY);
		const storedDice = readJson(DICE_KEY);
		this.coin = parseCoin(storedCoin);
		this.dice = parseDice(storedDice);
		this.#coinExtras = coinExtras(storedCoin);
		this.#diceExtras = diceExtras(storedDice);
		this.call = parseCall(readJson(CALL_KEY));
		this.sound = parseSound(read(SOUND_KEY));
		this.soundName = read(SOUND_NAME_KEY) ?? '';
		this.soundError = '';
		this.busy = false;
		this.bestOfRunning = false;
		this.outcome = null;
		this.#showIdle();
	}

	/** switches between the coin and a die; not while something is in the air */
	setSides(sides: Sides): void {
		if (this.busy || this.bestOfRunning || sides === this.dice.sides) return;
		this.#saveDice({ ...this.dice, sides });
		this.outcome = null;
		this.#showIdle();
	}

	setCall(call: Call): void {
		this.call = call;
		writeJson(CALL_KEY, call);
		this.outcome = null;
	}

	/** the user's number for the die in use (0: off) */
	setPick(pick: number): void {
		this.#saveDice(setPick(this.dice, pick));
		this.outcome = null;
	}

	addFlip(side: Side, now: number): void {
		this.#saveCoin(addFlip(this.coin, side, now));
	}

	/** marks the newest flip as the one that started the timer */
	markFlipTimer(): void {
		this.#saveCoin(markFlipTimer(this.coin));
	}

	addRoll(roll: DieRoll): void {
		this.#saveDice(addRoll(this.dice, roll));
	}

	/** "Reset stats": the coin's, or with a die in use only that die size's rolls */
	resetStats(now: number): void {
		if (this.isDice) this.#saveDice(clearDie(this.dice));
		else this.#saveCoin(resetCoin(now));
		this.result = { kind: 'cleared' };
	}

	/** keeps a picked sound; false (and `soundError`) when storage has no room for it */
	setSound(dataUrl: string, name: string): boolean {
		write(SOUND_KEY, dataUrl);
		// a full storage drops the write silently: read it back to know
		if (read(SOUND_KEY) !== dataUrl) {
			this.soundError = 'notSaved';
			return false;
		}
		write(SOUND_NAME_KEY, name);
		this.sound = dataUrl;
		this.soundName = name;
		this.soundError = '';
		return true;
	}

	/** back to the built-in sound */
	resetSound(): void {
		remove(SOUND_KEY);
		remove(SOUND_NAME_KEY);
		this.sound = '';
		this.soundName = '';
		this.soundError = '';
	}

	/** the result line and die face for the coin or die in use, before anything is thrown */
	#showIdle(): void {
		if (this.dice.sides === COIN) {
			const side = this.coin.hist.at(-1) ?? 'H';
			this.result = { kind: 'side', side };
			// the coin shows the side its line names (it is turned only when it shows the other one)
			const face = side === 'T' ? 180 : 0;
			if (((this.coinTurn % 360) + 360) % 360 !== face) this.coinTurn = face;
			return;
		}
		const last = lastRoll(this.dice);
		this.dieFace = last?.n ?? this.dice.sides;
		this.dieHit = false;
		this.result = last ? { kind: 'rolled', n: last.n } : { kind: 'die', sides: this.dice.sides };
	}

	#saveCoin(coin: CoinSave): void {
		this.coin = coin;
		writeJson(COIN_KEY, { ...this.#coinExtras, ...coin });
	}

	#saveDice(dice: DiceSave): void {
		this.dice = dice;
		writeJson(DICE_KEY, { ...this.#diceExtras, ...dice });
	}
}

export const coin = new CoinState();
