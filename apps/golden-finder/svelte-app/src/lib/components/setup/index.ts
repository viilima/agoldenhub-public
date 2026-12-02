// The finder's start setup: the shared walkthrough (@agoldenhub/page-parts) with the finder's Settings cards. The first
// time (`ag-setup-done`, the released app's key), it opens by itself; App.svelte shows its screen while it is open.
import { Walkthrough } from '@agoldenhub/page-parts';
import { settingsSteps } from './steps.js';

export { settingsSteps } from './steps.js';
export const walkthrough = new Walkthrough({ steps: settingsSteps });
