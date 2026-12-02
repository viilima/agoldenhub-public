// The hub's start setup: the shared walkthrough (@agoldenhub/page-parts) with the hub's Settings cards and Android's
// Back key.
import { Walkthrough as SharedWalkthrough } from '@agoldenhub/page-parts';
import { onBack } from '#lib/host.js';
import { settingsSteps } from './steps.js';

export { isSetupDone, veil } from '@agoldenhub/page-parts';

export class Walkthrough extends SharedWalkthrough {
	constructor() {
		super({ steps: () => settingsSteps, onBack });
	}
}

export const walkthrough = new Walkthrough();
