// Once per device: the first time the app opens, and once after updating from a version that didn't have the start
// setup, it opens by itself (nothing here sets or resets a setting: the screens show the app's own controls).
import { isSetupDone, veil } from '@agoldenhub/page';
import { untrack } from 'svelte';
import type { Walkthrough } from './walkthrough.svelte.js';

/** the app's screen is never kept hidden longer than this, even when the setup can't open */
const LONGEST_VEIL = 4000;

/** Call while a component is being set up (SetupCard): the setup opens once every screen has something to show (the
 * app rows wait for the app's answer), or once it is known they won't (no app to answer: a plain browser). */
export function firstRun(walkthrough: Walkthrough): void {
	if (isSetupDone(walkthrough.doneKey)) {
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
		if (!walkthrough.canOpen) return;
		pending = false;
		untrack(() => {
			if (isSetupDone(walkthrough.doneKey) || walkthrough.isOpen) return;
			if (!walkthrough.start()) veil(false);
		});
	});
}
