// The first-run "Start setup" while it is on screen: which step shows, and what opening and closing it does to the rest
// of the page. The app passes in its steps (its Settings cards), where "done" is kept, and its Back key.
import { markSetupDone } from '@agoldenhub/page';
import type { Component } from 'svelte';

/** one screen of the start setup between the welcome and "All set": one of the app's Settings cards, live */
export type SetupStep = {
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
	/** the localStorage key that remembers the setup was done (also given to `paintSetupWait` in the page's boot) */
	doneKey: string;
	/** the groups of settings, in the order Settings shows them; the ones not ready at a start are left out. A function
	 * is read at each start (for steps that import the module holding the walkthrough) */
	steps: readonly SetupStep[] | (() => readonly SetupStep[]);
	/** the app's Back key: takes a handler (it answers true when it dealt with the key), returns what removes it */
	onBack?: (handler: () => boolean) => () => void;
	/** true once it is known that the steps that wait (`ready` false) will get nothing to show (no host to answer) */
	noAnswer?: () => boolean;
}

export class Walkthrough {
	isOpen = $state(false);
	/** the groups of settings; around them, the welcome screen and the last one */
	steps = $state.raw<SetupStep[]>([]);
	index = $state(0);
	count = $derived(this.steps.length + 2);
	isFirst = $derived(this.index === 0);
	isLast = $derived(this.index === this.count - 1);
	/** the settings group on screen; undefined on the welcome and last screens */
	step = $derived<SetupStep | undefined>(this.steps[this.index - 1]);
	readonly doneKey: string;

	#options: WalkthroughOptions;
	#stopBack: (() => void) | undefined;
	#afterClose: (() => void) | undefined;

	constructor(options: WalkthroughOptions) {
		this.#options = options;
		this.doneKey = options.doneKey;
	}

	/** every step has something to show, or it is known that some never will (read in an effect: it follows both) */
	get canOpen(): boolean {
		return (
			this.#steps().every((step) => !step.ready || step.ready()) || !!this.#options.noAnswer?.()
		);
	}

	#steps(): readonly SetupStep[] {
		const steps = this.#options.steps;
		return typeof steps === 'function' ? steps() : steps;
	}

	/** Returns whether the setup is on screen. */
	start({ afterClose }: { afterClose?: () => void } = {}): boolean {
		if (this.isOpen) return true;
		this.steps = this.#steps().filter((step) => !step.ready || step.ready());
		this.index = 0;
		this.#afterClose = afterClose;
		this.isOpen = true; // the page shows SetupScreen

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
		markSetupDone(this.doneKey);
		this.#stopBack?.();
		this.#afterClose?.();
	}
}
