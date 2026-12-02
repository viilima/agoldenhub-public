// Starting the app: everything with a side effect is here, and runs when a shell's main.ts calls start(). Importing any
// other file does nothing by itself.
import { app } from 'electron';
import {
	filesFolder,
	noSpellcheck,
	prepare,
	textSizeKeys,
	trayWritten
} from '@agoldenhub/desktop-kit/shell';
import { APP_ID, APP_NAME, state } from '../base/index.js';
import { claim, olderFilesDirs, setFilesDir, setupHome } from '../platform/index.js';
import { registerCalls } from '../actions/index.js';
import { engineClose } from '../core/index.js';
import { createWindow, showWindow } from './window.js';

/** before-quit: the first time, the quit waits for tray.json's writes still on their way, then is asked for again */
let flushed = false;
function quit(e: Electron.Event): void {
	state.quitting = true;
	// the engines' hidden windows first: their close would otherwise only hide them
	engineClose();
	if (flushed) return;
	e.preventDefault();
	void trayWritten().finally(() => {
		flushed = true;
		app.quit();
	});
}

/** @returns false: another copy is open (it was asked what to do) and this one ends */
export function start(): boolean {
	// everything in ~/aGolden/aGoldenFinder (Settings, Files, bin); the old settings folder is moved there once. First:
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
		// Settings → Where files are saved: the folder Save writes to (after setupHome: savedir.json is in userData)
		const files = filesFolder({ older: olderFilesDirs() });
		setFilesDir(() => files.dir());
		await prepare();
		createWindow();
	});
	app.on('window-all-closed', () => {
		app.quit();
	});
	app.on('before-quit', quit);
	return true;
}
