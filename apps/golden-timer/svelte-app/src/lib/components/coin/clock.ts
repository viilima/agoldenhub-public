// One clock for the "5 min ago" texts: `now` is the time, and reading it inside an effect or the markup keeps it
// current every `everyMs` while the page shows. No timer runs while nothing reads it or the page is hidden.
import { createSubscriber } from 'svelte/reactivity';
import { on } from 'svelte/events';

export class Clock {
	#subscribe: () => void;

	constructor(everyMs: number) {
		this.#subscribe = createSubscriber((update) => {
			let timer: ReturnType<typeof setInterval> | undefined;
			const run = (): void => {
				clearInterval(timer);
				timer = undefined;
				if (document.visibilityState !== 'hidden') timer = setInterval(update, everyMs);
			};
			run();
			// back on screen: up to date at once, then on the interval again
			const stop = on(document, 'visibilitychange', () => {
				if (document.visibilityState !== 'hidden') update();
				run();
			});
			return () => {
				stop();
				clearInterval(timer);
			};
		});
	}

	get now(): number {
		this.#subscribe();
		return Date.now();
	}
}
