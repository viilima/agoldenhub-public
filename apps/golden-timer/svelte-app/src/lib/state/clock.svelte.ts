// The one clock every countdown and "5 min ago" on the page reads: `now`, advanced by a single interval that runs only while
// something holds it and the page is visible, as often as its most eager holder asks. What is left of a timer is always
// endsAt - now.
import { on } from 'svelte/events';

/** how often the clock steps while something counts down (ms) */
export const TICK_MS = 200;

class Clock {
	now = $state(Date.now());
	/** who holds the clock → how often they need it to step (ms) */
	#holders = new Map<string, number>();
	#interval: ReturnType<typeof setInterval> | undefined;
	#everyMs = 0;

	/** `who` needs the time (true) every `everyMs`, or no longer (false); the clock runs while anyone does */
	hold(who: string, counting: boolean, everyMs = TICK_MS): void {
		if (counting) this.#holders.set(who, everyMs);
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
			this.#stop();
		};
	}

	#apply(): void {
		const everyMs =
			this.#holders.size && !document.hidden ? Math.min(...this.#holders.values()) : 0;
		if (everyMs === this.#everyMs) return;
		this.#stop();
		if (!everyMs) return;
		this.now = Date.now();
		this.#everyMs = everyMs;
		this.#interval = setInterval(() => {
			this.now = Date.now();
		}, everyMs);
	}

	#stop(): void {
		clearInterval(this.#interval);
		this.#interval = undefined;
		this.#everyMs = 0;
	}
}

export const clock = new Clock();
