// "Press again to be sure": a button that only acts on its Nth press, each one within `windowMs` of the last.

export class PressToConfirm {
	#needed: number;
	#windowMs: number;
	#timer: ReturnType<typeof setTimeout> | undefined;
	/** presses still missing */
	left = $state(0);

	/** `needed` presses in all; `windowMs`: how long a press waits for the next */
	constructor(needed: number, windowMs: number) {
		this.#needed = needed;
		this.#windowMs = windowMs;
		this.left = needed;
	}

	/** at least one press is in, and the rest are awaited */
	get isArmed(): boolean {
		return this.left < this.#needed;
	}

	/** true on the last press (and it starts over) */
	press(): boolean {
		this.left--;
		if (this.left > 0) {
			clearTimeout(this.#timer);
			this.#timer = setTimeout(() => {
				this.disarm();
			}, this.#windowMs);
			return false;
		}
		this.disarm();
		return true;
	}

	disarm(): void {
		clearTimeout(this.#timer);
		this.left = this.#needed;
	}
}
