// Once per device: the first time the app opens, and once after updating from a version that didn't have the start
// setup, it opens by itself (nothing here sets or resets a setting: the screens show the app's own controls).
import { untrack } from 'svelte';
import { hub } from '#lib/state/index.js';
import { settingsSteps } from './steps.js';
import { isSetupDone, veil, walkthrough } from './walkthrough.svelte.js';

/** the app's screen is never kept hidden longer than this, even when the setup can't open */
const LONGEST_VEIL = 4000;

/** Call while a component is being set up (SetupCard): the setup opens once every screen has something to show (the
 * app rows wait for the app's answer), or once it is known they won't (no app to answer: a plain browser). */
export function firstRun(): void {
	if (isSetupDone()) {
		veil(false);
		return;
	}
	let pending = true;

	$effect(() => {
		const timer = setTimeout(() => {
			veil(false);
		}, LONGEST_VEIL);
		return () => {
			clearTimeout(timer);
		};
	});

	$effect(() => {
		if (!pending) return;
		const everythingShows = settingsSteps.every((step) => !step.ready || step.ready());
		if (!everythingShows && hub.error === null) return;
		pending = false;
		untrack(() => {
			if (isSetupDone() || walkthrough.isOpen) return;
			if (!walkthrough.start()) veil(false);
		});
	});
}
