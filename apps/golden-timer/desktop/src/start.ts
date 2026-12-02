// Starting aGoldenTimer's main process: everything with a side effect is here, and runs when a shell's main.ts
// (../windows, ../linux-appimage) calls start(). Importing any other file does nothing by itself.
import path from 'node:path';
import os from 'node:os';
import { app, type BrowserWindow, dialog, ipcMain } from 'electron';
import { isTrustedSender } from '@agoldenhub/desktop-kit/base';
import { claim, file as ownFile, setupHome } from '@agoldenhub/desktop-kit/platform';
import { servePage } from '@agoldenhub/desktop-kit/core';
import {
	attach,
	close as closeToTray,
	noSpellcheck,
	okToQuit,
	prepare,
	secureWindow,
	textSizeKeys,
	trayWritten
} from '@agoldenhub/desktop-kit/shell';
import { asString, errorMessage } from '@agoldenhub/types';
import { registerCalls } from './calls.js';
import { bringOverWindows, linuxDone, linuxItems, pageHost, windowsPlaces } from './old-data.js';

/** the product name: the window title, and the data folder ~/aGolden/aGoldenTimer */
const APP = 'aGoldenTimer';
/** this package's folder: preload.cjs is in it (node_modules/@agoldenhub/golden-timer-desktop in the asar) */
const ROOT = path.resolve(import.meta.dirname, '..');
const PRELOAD = path.join(ROOT, 'preload.cjs');
/** the window and tray icon (icons/icon.ico is only for electron-builder) */
const ICON = path.join(ROOT, 'icons', 'icon.png');

let win: BrowserWindow | null = null;
/** on the way out: the X and the tray stop asking */
let quitting = false;

function showWindow(): void {
	if (!win || win.isDestroyed()) return;
	if (win.isMinimized()) win.restore();
	win.show();
	win.focus();
}

function createWindow(pageUrl: string): void {
	// the kit's guards: no Node, sandboxed, navigation only inside the page's address, no window.open, no permission
	win = secureWindow({
		width: 1100,
		height: 860,
		minWidth: 460,
		minHeight: 500,
		title: APP,
		autoHideMenuBar: true,
		backgroundColor: '#14161a',
		icon: ICON,
		pageUrl,
		// this app's own preload: the `timer` channel and the old Linux data (not the kit's)
		preload: PRELOAD,
		webPreferences: {
			// timers keep counting and alarms ring while the window is minimized or hidden
			backgroundThrottling: false,
			// a finished timer rings without the page being touched first
			autoplayPolicy: 'no-user-gesture-required'
		}
	});
	const w = win;
	w.removeMenu();
	// its place and size, and the Settings switches "Minimize / Close to the system tray", "Ask before quitting" and the
	// danger zone (window.trayOpt). Its tray icon is made only when the window is about to be hidden.
	attach(w, { pageUrl, icon: ICON, name: APP, lastResortIcon: true });
	// the X: only "Close to the system tray" decides (off: it quits, after "Ask before quitting" when that is on)
	w.on('close', (e) => {
		if (quitting) return;
		if (closeToTray()) {
			e.preventDefault();
			w.hide();
		} else if (!okToQuit()) e.preventDefault();
	});
	w.loadURL(pageUrl).catch(cannotStart);
}

/** Something the start needs failed: without a window the app can't be used (or even shown again), so it says why
 * and ends, as aGoldenHub does. */
function cannotStart(e: unknown): void {
	dialog.showErrorBox(APP, `${APP} couldn't start: ${errorMessage(e)}`);
	app.exit(1);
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
	// ~/aGolden/aGoldenTimer/Settings (the product name), where 1.3 kept everything: before the claim, which writes
	// there. Each moved file is checked byte for byte, and a half-made move is cleared for the next start
	setupHome({ thorough: true });
	if (!claim(app, APP)) return false;
	noSpellcheck();
	textSizeKeys();
	app.on('second-instance', showWindow);
	app.on('window-all-closed', () => {
		app.quit();
	});
	// the tray switches are written before the app goes
	let held = false;
	app.on('before-quit', (e) => {
		quitting = true;
		if (held) return;
		held = true;
		e.preventDefault();
		void trayWritten().finally(() => {
			app.quit();
		});
	});
	void bringOver()
		.then(() => app.whenReady())
		.then(() => {
			// the page's saved data belongs to this address; nothing listens on it, the app answers from page/
			const host = pageHost(app.getPath('userData'));
			const pageUrl = `http://${host}/`;
			oldDataCalls(pageUrl);
			registerCalls(pageUrl, () => win);
			servePage(host, path.join(app.getAppPath(), 'page'));
			return prepare().then(() => {
				createWindow(pageUrl);
			});
		})
		.catch(cannotStart);
	return true;
}
