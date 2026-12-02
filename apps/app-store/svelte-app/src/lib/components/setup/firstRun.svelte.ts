// Once per device: the first time the app opens, and once after updating from a version that didn't have the start
// setup, it opens by itself (nothing here sets or resets a setting: the screens show the app's own controls).
import { firstRun as sharedFirstRun } from '@agoldenhub/page-parts';
import { hub } from '#lib/state/index.js';
import { settingsSteps } from './steps.js';
import { walkthrough } from './walkthrough.svelte.js';

/** Call while a component is being set up (SetupCard): the setup opens once every screen has something to show (the
 * app rows wait for the app's answer), or once it is known they won't (no app to answer: a plain browser). */
export function firstRun(): void {
	sharedFirstRun(walkthrough, canOpen);
}

/** every screen has something to show, or it is known some won't (no app to answer: a plain browser) */
export const canOpen = (): boolean =>
	settingsSteps.every((step) => !step.ready || step.ready()) || hub.error !== null;
