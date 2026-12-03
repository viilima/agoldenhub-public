// The name bar's "Check for updates" button: its words while it works, then how it went for a moment, fading back.
import { Timer } from '@agoldenhub/types';

export interface CheckButtonTexts {
	/** the usual words */
	idle: string;
	/** while it checks */
	busy: string;
}

const ENGLISH: CheckButtonTexts = { idle: 'Check for updates', busy: 'Checking for updates…' };

/** how long the result stays, then how long it takes to fade (ms) */
export const CHECK_RESULT_MS = 2500;
export const CHECK_FADE_MS = 300;

export class CheckButtonState {
	#texts: CheckButtonTexts;
	label = $state('');
	busy = $state(false);
	faded = $state(false);
	#fade = new Timer();
	#reset = new Timer();

	constructor(texts: CheckButtonTexts = ENGLISH) {
		this.#texts = texts;
		this.label = texts.idle;
	}

	/** showing its usual words: not checking, no result on show */
	get resting(): boolean {
		return !this.busy && this.label === this.#texts.idle;
	}

	start(): void {
		this.#fade.stop();
		this.#reset.stop();
		this.busy = true;
		this.faded = false;
		this.label = this.#texts.busy;
	}

	/** shows `result` for a moment, then fades back to the usual words */
	finish(result: string): void {
		this.busy = false;
		this.label = result;
		this.#fade.start(() => {
			this.faded = true;
			this.#reset.start(() => {
				this.label = this.#texts.idle;
				this.faded = false;
			}, CHECK_FADE_MS);
		}, CHECK_RESULT_MS);
	}

	/** back to the usual words at once (an update was found: the app's own button takes over) */
	reset(): void {
		this.#fade.stop();
		this.#reset.stop();
		this.busy = false;
		this.faded = false;
		this.label = this.#texts.idle;
	}
}
