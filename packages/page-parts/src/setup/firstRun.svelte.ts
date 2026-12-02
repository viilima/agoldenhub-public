// Once per device: the first time the app opens, and once after updating from a version that didn't have the start
// setup, it opens by itself (nothing here sets or resets a setting: the screens show the app's own controls).
import { untrack } from 'svelte';
import { isSetupDone, veil, type Walkthrough } from './walkthrough.svelte.js';

/** the app's screen is never kept hidden longer than this, even when the setup can't open */
const LONGEST_VEIL = 4000;

/**
 * Call while a component is being set up (the app's Settings card for the setup): the setup opens once `canOpen` says
 * so (every screen has something to show, or it is known some won't: no app to answer in a plain browser).
 */
export function firstRun(walkthrough: Walkthrough, canOpen: () => boolean = () => true): void {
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
		if (!canOpen()) return;
		pending = false;
		untrack(() => {
			if (isSetupDone() || walkthrough.isOpen) return;
			if (!walkthrough.start()) veil(false);
		});
	});
}
