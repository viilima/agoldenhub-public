// The state of the Danger zone card. Each button is pressed 3 times before the app is asked to do anything.

import type { DangerAction, DangerBridge, DangerInfo } from '@agoldenhub/page';
import { errorMessage } from '@agoldenhub/types';
import type { DangerTexts } from './danger-texts.js';
import { PressToConfirm } from './press-to-confirm.svelte.js';

interface Offered {
	action: DangerAction;
	label: string;
	why: string;
}

const PRESSES_NEEDED = 3;
const DISARM_AFTER_MS = 5000;

/**
 * The buttons this app can offer, in the order they show.
 */
function offeredActions(info: DangerInfo, texts: DangerTexts): Offered[] {
	const can = info.can || {};
	const offered: Offered[] = [];
	if (can.reset)
		offered.push({
			action: 'reset',
			label: texts.reset,
			why: texts.resetWhy
		});
	if (can.uninstall)
		offered.push({
			action: 'uninstall',
			label: info.android ? texts.uninstallAndroid : texts.uninstall,
			why: info.android ? texts.uninstallAndroidWhy : texts.uninstallWhy
		});
	if (can.uninstallAll)
		offered.push({
			action: 'uninstallAll',
			label: texts.uninstallAll,
			why: texts.uninstallAllWhy
		});
	return offered;
}

class DangerButton {
	#presses = new PressToConfirm(PRESSES_NEEDED, DISARM_AFTER_MS);
	/** the app has been asked and hasn't answered yet (its own pop-up is up) */
	isRunning = $state(false);
	#opening: DangerOpening;
	#action: DangerAction;
	#label: string;
	#bridge: DangerBridge;
	#texts: DangerTexts;
	readonly why: string;

	constructor(
		opening: DangerOpening,
		{ action, label, why }: Offered,
		bridge: DangerBridge,
		texts: DangerTexts
	) {
		this.#opening = opening;
		this.#action = action;
		this.#label = label;
		this.why = why;
		this.#bridge = bridge;
		this.#texts = texts;
	}

	get isArmed(): boolean {
		return this.#presses.isArmed;
	}

	get text(): string {
		return this.isArmed ? this.#texts.pressMore(this.#presses.left) : this.#label;
	}

	press(): void {
		// the disabled attribute only reaches the DOM a moment later, so it's checked here too
		if (this.isRunning) return;
		if (!this.#presses.press()) return;
		this.isRunning = true;
		this.#opening.message = '';
		Promise.resolve(this.#bridge.run(this.#action)).then(
			(result) => {
				// the app asks in its own pop-up; nothing happens on a No
				this.isRunning = false;
				if (result.ok === false && !result.cancelled && result.note)
					this.#opening.message = result.note;
			},
			(error: unknown) => {
				this.isRunning = false;
				this.#opening.message = this.#texts.failed + errorMessage(error);
			}
		);
	}

	disarm(): void {
		this.#presses.disarm();
	}
}

/** What's under the heading, from one time the card is opened to the next */
class DangerOpening {
	buttons = $state.raw<DangerButton[]>([]);
	/** why the last action didn't happen */
	message = $state('');

	offer(info: DangerInfo, bridge: DangerBridge, texts: DangerTexts): void {
		this.buttons = offeredActions(info, texts).map(
			(offered) => new DangerButton(this, offered, bridge, texts)
		);
	}

	dispose(): void {
		for (const button of this.buttons) button.disarm();
	}
}

export class DangerCard {
	isOpen = $state(false);
	/**
	 * Made anew each time the card opens (all buttons ready, no message), so a late answer from an earlier opening
	 * changes nothing on screen. Null until the first time.
	 */
	opening = $state.raw<DangerOpening | null>(null);
	/** what the app said it can do, once it has answered */
	#info: DangerInfo | null = null;
	#bridge: DangerBridge;
	#texts: DangerTexts;

	constructor(bridge: DangerBridge, texts: DangerTexts) {
		this.#bridge = bridge;
		this.#texts = texts;
	}

	toggle(): void {
		this.isOpen = !this.isOpen;
		if (!this.isOpen) return;
		this.dispose();
		const opening = new DangerOpening();
		this.opening = opening;
		const info = this.#info ? Promise.resolve(this.#info) : this.#bridge.info();
		info.then(
			(answer) => {
				// an unreadable answer is not kept: no buttons this time, asked again at the next opening
				if (!answer) return;
				this.#info = answer;
				opening.offer(answer, this.#bridge, this.#texts);
			},
			() => {} // same for a failed call
		);
	}

	/** stops the pending timers */
	dispose(): void {
		this.opening?.dispose();
	}
}
