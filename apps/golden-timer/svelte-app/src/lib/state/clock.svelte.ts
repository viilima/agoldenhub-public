// The one clock every countdown and "5 min ago" on the page reads: `now`, advanced by a single interval that runs only while
// something holds it and the page is visible, as often as its most eager holder asks. What is left of a timer is always
// endsAt - now.
import { whileVisible } from '@agoldenhub/page';

/** how often the clock steps while something counts down (ms) */
export const TICK_MS = 200;

class Clock {
	now = $state(Date.now());
	/** who holds the clock → how often they need it to step (ms) */
	#holders = new Map<string, number>();
	/** stops the running tick (whileVisible: it rests while the page is hidden) */
	#stopTick: (() => void) | undefined;
	#everyMs = 0;

	/** `who` needs the time (true) every `everyMs`, or no longer (false); the clock runs while anyone does */
	hold(who: string, counting: boolean, everyMs = TICK_MS): void {
		if (counting) this.#holders.set(who, everyMs);
		else this.#holders.delete(who);
		this.#apply();
	}

	/** returns what stops the clock (a later hold() starts it again). Called once, at start. */
	listen(): () => void {
		return () => {
			this.#stop();
		};
	}

	#apply(): void {
		const everyMs = this.#holders.size ? Math.min(...this.#holders.values()) : 0;
		if (everyMs === this.#everyMs) return;
		this.#stop();
		if (!everyMs) return;
		this.now = Date.now();
		this.#everyMs = everyMs;
		// shown again: catches up at once
		this.#stopTick = whileVisible(everyMs, () => (this.now = Date.now()), { onShow: true });
	}

	#stop(): void {
		this.#stopTick?.();
		this.#stopTick = undefined;
		this.#everyMs = 0;
	}
}

export const clock = new Clock();
