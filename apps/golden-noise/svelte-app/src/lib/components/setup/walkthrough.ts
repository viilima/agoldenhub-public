// aGoldenNoise's start setup: its Settings cards as the steps, its Back key, and the released app's "done" key (the
// same one boot.ts reads at the first paint). The walkthrough itself is @agoldenhub/svelte-components'.
import { onBack } from '@agoldenhub/page';
import { setupTexts, Walkthrough } from '@agoldenhub/svelte-components';
import { settingsSteps } from './steps.js';

export const SETUP_DONE_KEY = 'ag-setup-done';

/** the words of the start setup and of its Settings card */
export const texts = setupTexts();

export const walkthrough = new Walkthrough({
	doneKey: SETUP_DONE_KEY,
	steps: settingsSteps,
	onBack,
	// the language list first (more than one language)
	language: true
});
