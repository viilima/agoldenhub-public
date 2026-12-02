// The first-run "Start setup" while it is on screen: which step shows, and what opening and closing it does to the rest
// of the page. The app passes in its steps (its Settings cards), where "done" is kept, and its Back key.
import { hasLanguageChoice, markLanguageAsked } from '@agoldenhub/i18n';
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
	/** the groups of settings, in the order Settings shows them; the ones not ready at a start are left out */
	steps: readonly SetupStep[];
	/** the app's Back key: takes a handler (it answers true when it dealt with the key), returns what removes it */
	onBack?: (handler: () => boolean) => () => void;
	/** true once it is known that the steps that wait (`ready` false) will get nothing to show (no host to answer) */
	noAnswer?: () => boolean;
	/** a first screen with the language list, before the welcome (only when there is more than one language) */
	language?: boolean;
}

/** sessionStorage: '1' while the page reloads in the language picked on the setup's first screen */
const RESUME_KEY = 'ag-setup-lang';

function takeResume(): boolean {
	try {
		const resume = sessionStorage.getItem(RESUME_KEY) === '1';
		sessionStorage.removeItem(RESUME_KEY);
		return resume;
	} catch {
		return false;
	}
}

export class Walkthrough {
	isOpen = $state(false);
	/** the groups of settings; around them, the welcome screen and the last one (and the language list first) */
	steps = $state.raw<SetupStep[]>([]);
	index = $state(0);
	/** the screens before the welcome: the language list, or none */
	readonly lead: 0 | 1;
	isFirst = $derived(this.index === 0);
	readonly doneKey: string;

	/** every screen: the language list (or not), the welcome, the groups of settings, the last one */
	get count(): number {
		return this.steps.length + 2 + this.lead;
	}
	get isLast(): boolean {
		return this.index === this.count - 1;
	}
	/** the language list is on screen */
	get isLanguage(): boolean {
		return this.lead === 1 && this.index === 0;
	}
	get isWelcome(): boolean {
		return this.index === this.lead;
	}
	/** the settings group on screen; undefined on the language, welcome and last screens */
	get step(): SetupStep | undefined {
		return this.steps[this.index - 1 - this.lead];
	}

	#options: WalkthroughOptions;
	#stopBack: (() => void) | undefined;
	#afterClose: (() => void) | undefined;

	constructor(options: WalkthroughOptions) {
		this.#options = options;
		this.doneKey = options.doneKey;
		this.lead = options.language && hasLanguageChoice ? 1 : 0;
	}

	/** every step has something to show, or it is known that some never will (read in an effect: it follows both) */
	get canOpen(): boolean {
		return (
			this.#options.steps.every((step) => !step.ready || step.ready()) ||
			!!this.#options.noAnswer?.()
		);
	}

	/** Returns whether the setup is on screen. */
	start({ afterClose }: { afterClose?: () => void } = {}): boolean {
		if (this.isOpen) return true;
		this.steps = this.#options.steps.filter((step) => !step.ready || step.ready());
		// back from a reload into the language picked on the first screen: carry on at the welcome
		this.index = takeResume() ? this.lead : 0;
		if (this.lead === 1) markLanguageAsked();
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

	/** The language picked on the first screen reloads the page: the setup comes back at the welcome. */
	resumeAfterReload(): void {
		try {
			sessionStorage.setItem(RESUME_KEY, '1');
		} catch {}
	}

	close(): void {
		if (!this.isOpen) return;
		this.isOpen = false;
		markSetupDone(this.doneKey);
		this.#stopBack?.();
		this.#afterClose?.();
	}
}
