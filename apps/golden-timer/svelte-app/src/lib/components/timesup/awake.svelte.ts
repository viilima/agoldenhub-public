// Keep the screen awake while a timer runs (a setting, `ff.awake`, off until turned on): the Screen Wake Lock, held
// while a timer counts down and the page is visible. Browsers drop the lock when the page hides; it is asked for again
// when it shows. Where there is no Wake Lock API, nothing happens. (The Android app will do this itself: host work.)
import { on } from 'svelte/events';
import { readJson, writeJson } from '@agoldenhub/page';
import { AWAKE_KEY, parseAwake } from './saved.js';

class KeepAwake {
	enabled = $state(parseAwake(readJson(AWAKE_KEY)));
	#holders = new Set<string>();
	#lock: WakeLockSentinel | null = null;
	#asking = false;

	setEnabled(enabled: boolean): void {
		this.enabled = enabled;
		writeJson(AWAKE_KEY, enabled);
		this.#apply();
	}

	/** `who` has a running timer (true) or not (false) */
	hold(who: string, running: boolean): void {
		if (running) this.#holders.add(who);
		else this.#holders.delete(who);
		this.#apply();
	}

	/** asks again when the page shows; returns what stops it. Called once, at start. */
	listen(): () => void {
		return on(document, 'visibilitychange', () => {
			this.#apply();
		});
	}

	#apply(): void {
		const want = this.enabled && this.#holders.size > 0 && !document.hidden;
		if (want && !this.#lock && !this.#asking && 'wakeLock' in navigator) {
			this.#asking = true;
			navigator.wakeLock
				.request('screen')
				.then((lock) => {
					this.#lock = lock;
					lock.addEventListener('release', () => {
						if (this.#lock === lock) this.#lock = null;
					});
					// it may no longer be wanted by the time it came
					this.#apply();
				})
				.catch(() => undefined)
				.finally(() => {
					this.#asking = false;
				});
		} else if (!want && this.#lock) {
			const lock = this.#lock;
			this.#lock = null;
			lock.release().catch(() => undefined);
		}
	}
}

export const keepAwake = new KeepAwake();
