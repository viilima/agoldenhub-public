// The start setup while it is on screen: which step shows, and what opening and closing it does to the rest of the page.
// Each app gives it its own Settings cards (`steps`) and, on Android, its Back key (`onBack`).
import type { Component } from 'svelte';
import { write } from '@agoldenhub/page';

/** one screen of the start setup: one of the app's Settings cards, live */
export type SettingsStep = {
	title: string;
	/** false until it has something to show */
	ready?: () => boolean;
} & (
	| {
			/** the component is rows without a card of their own */
			boxed: true;
			component: Component<Record<string, never>>;
	  }
	| { boxed?: false; component: Component<{ heading?: boolean }> }
);

export interface WalkthroughOptions {
	/** the app's Settings cards, in the order Settings shows them */
	steps: () => readonly SettingsStep[];
	/** registers a Back key handler (true: it took the key) and returns what removes it; none: no Back key */
	onBack?: (handler: () => boolean) => () => void;
}

const DONE_KEY = 'ag-setup-done';

/** has this device been through the start setup? (yes when that can't be known, so it never comes back forever) */
export function isSetupDone(): boolean {
	try {
		return localStorage.getItem(DONE_KEY) === '1';
	} catch {
		return true;
	}
}

function markSetupDone(): void {
	write(DONE_KEY, '1');
}

/** The first open keeps the app's screen hidden until the setup is up (the class SetupScreen's CSS looks for). */
export function veil(on: boolean): void {
	document.documentElement.classList.toggle('agsu-wait', on);
}

/** At boot, before the first paint: the app's screen stays hidden until the start setup is up, while it isn't done. */
export function veilFirstOpen(): void {
	if (!isSetupDone()) veil(true);
}

export class Walkthrough {
	isOpen = $state(false);
	/** the groups of settings; around them, the welcome screen and the last one */
	steps = $state.raw<SettingsStep[]>([]);
	index = $state(0);
	count = $derived(this.steps.length + 2);
	isFirst = $derived(this.index === 0);
	isLast = $derived(this.index === this.count - 1);
	/** the settings group on screen; undefined on the welcome and last screens */
	step = $derived<SettingsStep | undefined>(this.steps[this.index - 1]);

	#stopBack: (() => void) | undefined;
	#afterClose: (() => void) | undefined;
	#options: WalkthroughOptions;

	constructor(options: WalkthroughOptions) {
		this.#options = options;
	}

	/** Returns whether the setup is on screen. */
	start({ afterClose }: { afterClose?: () => void } = {}): boolean {
		if (this.isOpen) return true;
		this.steps = this.#options.steps().filter((step) => !step.ready || step.ready());
		this.index = 0;
		this.#afterClose = afterClose;
		this.isOpen = true; // the app's root shows SetupScreen

		// Android's Back key: the previous screen (on the first one, it leaves the setup as it is)
		this.#stopBack = this.#options.onBack?.(() => {
			if (this.isFirst) this.close();
			else this.back();
			return true;
		});
		return true;
	}

	next(): void {
		if (this.isLast) this.close();
		else this.index += 1;
	}

	back(): void {
		if (!this.isFirst) this.index -= 1;
	}

	close(): void {
		if (!this.isOpen) return;
		this.isOpen = false;
		markSetupDone();
		this.#stopBack?.();
		this.#afterClose?.();
	}
}
