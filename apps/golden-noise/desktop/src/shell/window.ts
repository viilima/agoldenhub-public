// The window: the kit's app window (appWindow: the secure window, its place and tray options, the X, a --hidden start)
// with aGoldenNoise's size, and the sound kept going while it is hidden.
import { appWindow } from '@agoldenhub/desktop-kit/shell';
import { APP_NAME, ICON, state } from '../base/index.js';
import { ownFile } from '../platform/index.js';
import { pageFile, pageUrl, save } from '../core/index.js';

const win = appWindow({
	name: APP_NAME,
	icon: ICON,
	pageFile,
	pageUrl,
	ownFile,
	state,
	size: { width: 480, height: 860, minWidth: 340, minHeight: 520 },
	webPreferences: {
		// the sound and the sleep timer keep going while the window is minimized or hidden
		backgroundThrottling: false,
		autoplayPolicy: 'no-user-gesture-required'
	},
	// Reset / Uninstall exit without 'will-quit': a half-written sound file is deleted here
	beforeExit: save.abandonSync
});

export const createWindow = (): Electron.BrowserWindow => win.create();
export const showWindow = (): void => {
	win.show();
};
