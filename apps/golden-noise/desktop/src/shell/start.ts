// Starting the app: everything with a side effect runs when a shell's main.ts calls start(). Importing any other file
// does nothing by itself. The start-up, the window, its tray options, the X and the quit are the kit's startApp(); this
// file gives it aGoldenNoise's names, its window and what it tidies on the way out.
import { startApp } from '@agoldenhub/desktop-kit/shell';
import { APP_ID, APP_NAME, ICON, state } from '../base/index.js';
import { pageFile, save } from '../core/index.js';
import { registerCalls } from '../actions/index.js';

/** @returns false: another copy is open (it was asked what to do) and this one ends */
export function start(): boolean {
	return startApp({
		name: APP_NAME,
		appId: APP_ID,
		icon: ICON,
		pageFile,
		window: {
			width: 480,
			height: 860,
			minWidth: 340,
			minHeight: 520,
			backgroundColor: '#14161a',
			autoHideMenuBar: true,
			webPreferences: {
				// the sound and the sleep timer keep going while the window is minimized or hidden
				backgroundThrottling: false,
				autoplayPolicy: 'no-user-gesture-required'
			}
		},
		state,
		registerCalls,
		// quitting (or Reset / Uninstall) in the middle of writing a sound file: the half-written file is deleted
		onWillQuit: save.abandonSync
	});
}
