// aGoldenNoise's start setup: its Settings cards as the steps and its Back key. The walkthrough itself is
// @agoldenhub/page-parts' (it keeps "done" under ag-setup-done, the released app's key, which boot.ts reads at the
// first paint).
import { onBack } from '@agoldenhub/page';
import { Walkthrough } from '@agoldenhub/page-parts';
import { settingsSteps } from './steps.js';

export const walkthrough = new Walkthrough({ steps: () => settingsSteps, onBack });
