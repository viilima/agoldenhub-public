// The hub's start setup: its Settings cards as the steps, its Back key, and when it may open by itself. The walkthrough
// itself is @agoldenhub/page-parts' (it keeps "done" under ag-setup-done, the key boot.ts reads at the first paint).
import { Walkthrough } from '@agoldenhub/page-parts';
import { onBack } from '#lib/host.js';
import { hub } from '#lib/state/index.js';
import { settingsSteps } from './steps.js';

export const walkthrough = new Walkthrough({ steps: () => settingsSteps, onBack });

/** every step has something to show, or the hub has no answer (a plain browser: the app rows never come) */
export const canOpen = (): boolean =>
	settingsSteps.every((step) => !step.ready || step.ready()) || hub.error !== null;
