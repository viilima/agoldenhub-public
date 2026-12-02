import { dialog } from 'electron';
import type { MessageBoxOptions, MessageBoxReturnValue } from 'electron';
import { state } from '../base/index.js';

/**
 * A warning pop-up over the window with the safe answer (the second button) preselected.
 * @returns `response` is 0 for the first button
 */
export function confirmBox(options: MessageBoxOptions): Promise<MessageBoxReturnValue> {
	const box: MessageBoxOptions = {
		type: 'warning',
		noLink: true,
		defaultId: 1,
		cancelId: 1,
		...options
	};
	return state.win ? dialog.showMessageBox(state.win, box) : dialog.showMessageBox(box);
}
