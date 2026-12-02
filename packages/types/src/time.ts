// Waiting: a promise that resolves later, and one replaceable timeout.

export const sleep = (ms: number): Promise<void> =>
	new Promise((resolve) => setTimeout(resolve, ms));

/** One pending timeout that starting again replaces. */
export class Timer {
	#id: unknown;

	start(callback: () => void, ms: number): void {
		this.stop();
		this.#id = setTimeout(callback, ms);
	}

	stop(): void {
		clearTimeout(this.#id);
	}
}
