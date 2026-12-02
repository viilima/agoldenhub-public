// The timer's start setup: the shared walkthrough (@agoldenhub/page-parts) with the timer's Settings cards. The first
// time, Settings' Start setup card opens it by itself; App.svelte shows its screen while it is open.
import { Walkthrough } from '@agoldenhub/page-parts';
import { settingsSteps } from './steps.js';

export { settingsSteps } from './steps.js';
export const walkthrough = new Walkthrough({ steps: () => settingsSteps });
