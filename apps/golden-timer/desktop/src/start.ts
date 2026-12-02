// Starting aGoldenTimer's main process: everything with a side effect is here, and runs when a shell's main.ts
// (../windows, ../linux-appimage) calls start(). Importing any other file does nothing by itself.
import path from 'node:path';
import os from 'node:os';
import { app, BrowserWindow, ipcMain } from 'electron';
import {
	claim,
	file as ownFile,
	guardWindow,
	isTrustedSender,
	noSpellcheck,
	servePage,
	textSizeKeys,
	useHome
} from '@agoldenhub/electron';
import { asString } from '@agoldenhub/types';
import { bringOverWindows, linuxDone, linuxItems, pageHost, windowsPlaces } from './old-data.js';

/** the product name: the window title, and the data folder ~/aGolden/aGoldenTimer */
const APP = 'aGoldenTimer';
/** this package's folder: preload.cjs is in it (node_modules/@agoldenhub/golden-timer-desktop in the asar) */
const ROOT = path.resolve(import.meta.dirname, '..');
const PRELOAD = path.join(ROOT, 'preload.cjs');

let win: BrowserWindow | null = null;

function showWindow(): void {
	if (!win || win.isDestroyed()) return;
	if (win.isMinimized()) win.restore();
	win.show();
	win.focus();
}

function createWindow(pageUrl: string): void {
	win = new BrowserWindow({
		width: 1100,
		height: 860,
		minWidth: 460,
		minHeight: 500,
		title: APP,
		autoHideMenuBar: true,
		backgroundColor: '#14161a',
		webPreferences: {
			preload: PRELOAD,
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: true,
			// timers keep counting and alarms ring while the window is minimized or hidden
			backgroundThrottling: false,
			// a finished timer rings without the page being touched first
			autoplayPolicy: 'no-user-gesture-required'
		}
	});
	win.removeMenu();
	guardWindow(win, pageUrl);
	void win.loadURL(pageUrl);
}

/**
 * Linux, once: the preload asks for what the version before 1.4 kept (sync, before the page's own scripts run), fills
 * the page's storage with it, then says it is done. Only the page itself may ask.
 */
function oldDataCalls(pageUrl: string): void {
	const userData = app.getPath('userData');
	ipcMain.on('timer-old', (e) => {
		const dataHome = process.env['XDG_DATA_HOME'] || path.join(os.homedir(), '.local', 'share');
		e.returnValue =
			process.platform === 'linux' && isTrustedSender(e, pageUrl)
				? linuxItems(userData, dataHome)
				: null;
	});
	ipcMain.on('timer-old-done', (e, from: unknown) => {
		if (isTrustedSender(e, pageUrl)) linuxDone(userData, asString(from));
		e.returnValue = true;
	});
}

/** Windows, once: the storage of the version before 1.4 is copied in before the page's storage is first opened */
async function bringOver(): Promise<void> {
	if (process.platform !== 'win32') return;
	const exe = (await ownFile()) || process.execPath;
	const env = (name: string): string => process.env[name] ?? '';
	bringOverWindows(
		app.getPath('userData'),
		windowsPlaces(env('APPDATA'), env('LOCALAPPDATA'), exe)
	);
}

/** Starts the app. Returns false when another copy already runs (this one then leaves). */
export function start(): boolean {
	// ~/aGolden/aGoldenTimer/Settings, where 1.3 kept everything: before the claim, which writes there
	useHome(APP);
	if (!claim(app, APP)) return false;
	noSpellcheck();
	textSizeKeys();
	app.on('second-instance', showWindow);
	app.on('window-all-closed', () => {
		app.quit();
	});
	void bringOver()
		.then(() => app.whenReady())
		.then(() => {
			// the page's saved data belongs to this address; nothing listens on it, the app answers from page/
			const host = pageHost(app.getPath('userData'));
			const pageUrl = `http://${host}/`;
			oldDataCalls(pageUrl);
			servePage(host, path.join(app.getAppPath(), 'page'));
			createWindow(pageUrl);
		});
	return true;
}
