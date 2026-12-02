// The window: made once, brought forward on demand, and told when to hide instead of quit.
import { refreshPage, saveNow, ulog } from '../core/index.js';
import {
	errorMessage,
	ICON,
	PRELOAD,
	START_HIDDEN,
	state,
	UI_INDEX,
	UI_URL
} from '../base/index.js';
import { BrowserWindow } from 'electron';
import {
	attachTray as trayAttach,
	closeToTray as trayWantsClose,
	guardWindow,
	okToQuit
} from '@agoldenhub/electron';
function agShow(w: BrowserWindow): void {
	const max = w.isMaximized();
	if (!w.isVisible()) w.show();
	if (w.isMinimized()) w.restore();
	if (max && !w.isMaximized()) w.maximize();
	w.focus();
}
function showWindow(): void {
	if (!state.win || state.win.isDestroyed()) createWindow();
	else agShow(state.win);
}
function createWindow(): void {
	const win = new BrowserWindow({
		width: 620,
		height: 900,
		minWidth: 400,
		minHeight: 420,
		title: 'aGoldenHub',
		autoHideMenuBar: true,
		backgroundColor: '#121417',
		show: !START_HIDDEN || !!state.win,
		icon: ICON,
		webPreferences: {
			preload: PRELOAD,
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: true
		}
	});
	state.win = win;
	// the page goes nowhere but its own files, opens no window, gets no browser permission; web links open outside
	guardWindow(win, UI_URL, ulog);
	win.loadFile(UI_INDEX).catch((e: unknown) => {
		ulog(`the page didn't load: ${errorMessage(e)}`);
	});
	trayAttach(win, {
		pageUrl: UI_URL,
		icon: ICON,
		name: 'aGoldenHub',
		tray: () => state.tray
	}); // the window's placement, and what the tray switches in Settings do
	// the X: only "Close to the system tray" decides (off: it quits, whatever else is on)
	win.on('close', (e) => {
		if (!state.quitting && trayWantsClose()) {
			e.preventDefault();
			win.hide();
		} else if (!state.quitting && !okToQuit()) e.preventDefault();
	});
	// Windows is shutting down or signing out: 'before-quit' never comes, so what is only in memory (use tracking since
	// its last save) is written now
	win.on('session-end', saveNow);
	// coming back to the window looks at what's installed again, but not more than once a minute (it asks for versions and searches folders)
	let focusAt = 0;
	win.on('focus', () => {
		if (Date.now() - focusAt < 60000) return;
		focusAt = Date.now();
		void refreshPage();
	});
}

export { createWindow, showWindow };
