// The window: the kit's app window (appWindow: the secure window, its place and tray options, the X, a --hidden start)
// with aGoldenFinder's size. Its engines' hidden windows close with it.
import { appWindow } from '@agoldenhub/desktop-kit/shell';
import { APP_NAME, ICON, state } from '../base/index.js';
import { ownFile } from '../platform/index.js';
import { engineClose, pageFile, pageUrl } from '../core/index.js';

const win = appWindow({
	name: APP_NAME,
	icon: ICON,
	pageFile,
	pageUrl,
	ownFile,
	state,
	// the released app's size: room for the results beside the picture
	size: { width: 1280, height: 960, minWidth: 380, minHeight: 500 },
	// a search keeps going while the window is minimized or hidden
	webPreferences: { backgroundThrottling: false },
	onClosed: () => {
		engineClose();
	}
});

export const createWindow = (): Electron.BrowserWindow => win.create();
export const showWindow = (): void => {
	win.show();
};
