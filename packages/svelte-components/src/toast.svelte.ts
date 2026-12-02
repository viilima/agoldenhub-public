// The state behind a Toast: one message at a time at the bottom of the screen, for a moment; a new one replaces the old
// one and its timer.
import { Timer } from '@agoldenhub/types';

/** how long a message stays when the caller doesn't say */
const SHOWN_MS = 3500;

export interface ToastOptions {
	/** takes a message somewhere else instead of the toast (true: it was taken), e.g. onto a screen covering the page */
	divert?: (message: string) => boolean;
}

export class ToastState {
	message = $state('');
	shown = $state(false);
	/** a closable message takes clicks and has a ✕ */
	closable = $state(false);
	#timer = new Timer();
	#divert: ((message: string) => boolean) | undefined;

	constructor({ divert }: ToastOptions = {}) {
		this.#divert = divert;
	}

	/** `ms`: how long it stays (default 3.5 s) */
	show(message: string, ms?: number, closable?: boolean): void {
		if (this.#divert?.(message)) return;
		this.closable = !!closable;
		this.message = message;
		this.shown = true;
		this.#timer.start(() => (this.shown = false), ms || SHOWN_MS);
	}

	close(): void {
		this.#timer.stop();
		this.shown = false;
		this.closable = false;
	}
}
