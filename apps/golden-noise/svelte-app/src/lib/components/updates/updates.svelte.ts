// The update line at the top of the window: what the last check said, a newer version waiting, and the name bar's
// Check for updates button.
import { CheckButtonState, updatesTexts } from '@agoldenhub/svelte-components';
import { isFrench } from '@agoldenhub/page';
import { texts } from './texts.js';

/** how the last check ended */
export type CheckOutcome = 'upToDate' | 'available' | 'failed';

class UpdateLine {
	busy = $state(false);
	message = $state('');
	/** the newer version found, or '' */
	latest = $state('');
	/** how the last check ended ('' before any) */
	outcome = $state<CheckOutcome | ''>('');
}
export const updateLine = new UpdateLine();

/** the name bar's Check for updates: its words while it checks, then how it went for a moment */
export const checkButton = new CheckButtonState({
	idle: updatesTexts(isFrench).check,
	busy: texts.buttonBusy
});
