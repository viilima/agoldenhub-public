// Starting the app: everything with a side effect is here, and runs when a shell's main.ts calls start(). Importing any
// other file does nothing by itself.
import { app } from 'electron';
import { confirmStarted } from '@agoldenhub/desktop-kit/actions';
import { noSpellcheck, prepare, textSizeKeys, trayWritten } from '@agoldenhub/desktop-kit/shell';
import { APP_ID, APP_NAME, state } from '../base/index.js';
import { claim, setupHome } from '../platform/index.js';
import { save } from '../core/index.js';
import { registerCalls } from '../actions/index.js';
import { createWindow, showWindow } from './window.js';

/** before-quit: the first time, the quit waits for tray.json's writes still on their way, then is asked for again */
let flushed = false;
function quit(e: Electron.Event): void {
	state.quitting = true;
	if (flushed) return;
	e.preventDefault();
	void trayWritten().finally(() => {
		flushed = true;
		app.quit();
	});
}

/** @returns false: another copy is open (it was asked what to do) and this one ends */
export function start(): boolean {
	// everything in ~/aGolden/aGoldenNoise (Settings, Files, bin); the old settings folder is moved there once. First:
	// the single-instance claim below already writes into userData
	setupHome();
	noSpellcheck();
	textSizeKeys();
	// one copy at a time: a second one offers to show or force-close the open one
	if (!claim(app, APP_NAME)) return false;
	app.setAppUserModelId(APP_ID);
	registerCalls();
	app.on('second-instance', showWindow);
	// the tray switches and the window's last place are read before the window opens (as the hub does)
	void app.whenReady().then(async () => {
		await prepare();
		createWindow();
		// an update just put this copy in place: it started, so the old one isn't put back
		void confirmStarted();
	});
	app.on('window-all-closed', () => {
		app.quit();
	});
	app.on('before-quit', quit);
	// quitting in the middle of writing a sound file: the half-written file is deleted
	app.on('will-quit', save.abandonSync);
	return true;
}
