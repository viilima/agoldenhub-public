// The one clock every countdown and "5 min ago" on the page reads: `now`, advanced by a single interval that runs only while
// something counts down (a holder) and the page is visible. What is left of a timer is always endsAt - now.
import { on } from 'svelte/events';

/** how often the clock steps while something counts down (ms) */
export const TICK_MS = 200;

class Clock {
	now = $state(Date.now());
	#holders = new Set<string>();
	#interval: ReturnType<typeof setInterval> | undefined;

	/** `who` counts down (true) or stopped (false); the clock runs while anyone does */
	hold(who: string, counting: boolean): void {
		if (counting) this.#holders.add(who);
		else this.#holders.delete(who);
		this.#apply();
	}

	/** follows the page being hidden and shown again; returns what stops it. Called once, at start. */
	listen(): () => void {
		const stop = on(document, 'visibilitychange', () => {
			this.#apply();
		});
		return () => {
			stop();
			clearInterval(this.#interval);
			this.#interval = undefined;
		};
	}

	#apply(): void {
		const run = this.#holders.size > 0 && !document.hidden;
		if (run && this.#interval === undefined) {
			this.now = Date.now();
			this.#interval = setInterval(() => {
				this.now = Date.now();
			}, TICK_MS);
		} else if (!run && this.#interval !== undefined) {
			clearInterval(this.#interval);
			this.#interval = undefined;
		}
	}
}

export const clock = new Clock();
