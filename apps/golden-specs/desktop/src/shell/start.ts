// Starting the app: everything with a side effect runs when a shell's main.ts calls start(). Importing any other file
// does nothing by itself. The start-up, the window, its tray options, the X and the quit are the kit's startApp(); this
// file gives it aGoldenSpecs' names and its window.
import { startApp } from '@agoldenhub/desktop-kit/shell';
import { APP_ID, APP_NAME, ICON, state } from '../base/index.js';
import { pageFile } from '../core/index.js';
import { registerCalls } from '../actions/index.js';

/** @returns false: another copy is open (it was asked what to do) and this one ends */
export function start(): boolean {
	return startApp({
		name: APP_NAME,
		appId: APP_ID,
		icon: ICON,
		pageFile,
		window: {
			width: 1100,
			height: 980,
			minWidth: 380,
			minHeight: 500,
			backgroundColor: '#14161a',
			autoHideMenuBar: true
		},
		state,
		registerCalls
	});
}
