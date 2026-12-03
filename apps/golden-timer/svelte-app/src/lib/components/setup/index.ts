// The timer's start setup: the shared walkthrough (@agoldenhub/svelte-components) with the timer's Settings cards. The
// first time, Settings' Start setup card opens it by itself; App.svelte shows its screen while it is open.
import { setupTexts, Walkthrough } from '@agoldenhub/svelte-components';
import { isFrench } from '#lib/texts.js';
import { settingsSteps } from './steps.js';

export { settingsSteps } from './steps.js';

/** where "done" is kept (the same key boot.ts reads at the first paint) */
export const SETUP_DONE_KEY = 'ag-setup-done';

/** the words of the start setup and of its Settings card */
export const texts = setupTexts(isFrench);

export const walkthrough = new Walkthrough({
	doneKey: SETUP_DONE_KEY,
	// read at each start: the steps are Settings cards, which import this module
	steps: () => settingsSteps,
	// it opens right away; a card the host doesn't offer (Window) is left out
	noAnswer: () => true
});
