/* An aGolden app's start-up and its one window, for an app that keeps everything in its own folder (~/aGolden/<app>,
 * platform/home.ts) and shows its built page from page/index.html in its own folder (the asar when packaged):
 *   - the folder becomes userData first (the single-instance claim writes there), one copy at a time, the app's id;
 *   - once Electron is ready and tray.json / window.json are read, the page's window with every guard (window.ts), its
 *     place, the tray switches, Start with Windows / at sign-in and the Danger zone on the app's own folder (tray.ts),
 *     and "This app's folder" as that folder;
 *   - the X: "Close to the system tray" hides it, otherwise it quits (after "Ask before quitting" when that is on);
 *   - started with --hidden: never shown, tucked away at once (tray or minimized); a second start shows the window;
 *   - the quit waits for tray.json's writes still on their way.
 * What the app adds: its names and icon, its window's size, its calls, and what it tidies on the way out. aGoldenHub
 * has its own start (its tray menu, its helpers); aGoldenNoise and aGoldenSpecs start here. */
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { app, shell, type BrowserWindow } from 'electron';
import { errorMessage, PRELOAD, START_HIDDEN } from '../base/index.js';
import {
	claim,
	homeDir,
	ownFile,
	setupHome,
	startAtSignIn,
	startsAtSignIn
} from '../platform/index.js';
import { noSpellcheck, textSizeKeys } from './app.js';
import {
	attach,
	close as wantsTray,
	extend,
	okToQuit,
	prepare,
	trayWritten,
	tuck,
	type StartAtSignIn
} from './tray.js';
import { secureWindow, type SecureWindowOptions } from './window.js';

/** What the app's own files read and change while it runs (an ES module can't assign to a name it imported). */
export interface AppState {
	/** the window, null before it opens (written here) */
	win: BrowserWindow | null;
	/** true once the app is on its way out: the X then stops asking and hiding (an app's own quit call sets it too) */
	quitting: boolean;
}

export interface StartAppOptions {
	/** the product name: window title, tray, questions */
	name: string;
	/** the released app's id (Windows groups its windows and notifications by it) */
	appId: string;
	/** the window and tray icon (.png) */
	icon: string;
	/** the built page's index.html: the window loads it, and its file:// URL is the only sender the channels answer */
	pageFile: () => string;
	/** the window's size, colour and web preferences; the guards, title, icon, preload and `show` come from here */
	window: Omit<SecureWindowOptions, 'pageUrl' | 'preload' | 'title' | 'icon' | 'show'>;
	/** the app's shared state: `win` is kept up to date here, `quitting` set on the way out */
	state: AppState;
	/** the app's call channel (ipcMain.handle), registered once this copy is the only one */
	registerCalls: () => void;
	/**
	 * what the app tidies on the way out (a half-written file): run on 'will-quit', and just before Reset or Uninstall
	 * exits (which skips 'will-quit')
	 */
	onWillQuit?: () => void;
}

/**
 * Starts the app (see the top of this file). Call it from the shells' main.ts after clean().
 * @returns false: another copy is open (it was asked what to do) and this one ends
 */
export function startApp(o: StartAppOptions): boolean {
	const { state } = o;
	const pageUrl = (): string => pathToFileURL(o.pageFile()).href;

	/** Start with Windows / at sign-in, for this app's own file (nothing to start without one) */
	const startOption: StartAtSignIn = {
		get: async () => startsAtSignIn(await ownFile()),
		set: async (on) => {
			const file = await ownFile();
			if (file) await startAtSignIn(o.name, file, on);
		}
	};

	/** "This app's folder" (~/aGolden/<app>), with Open: where it keeps everything; none while run from source */
	async function appFolder(v: unknown): Promise<{ dir: string }> {
		if (!app.isPackaged) return { dir: '' };
		const dir = homeDir();
		try {
			await mkdir(dir, { recursive: true });
			if (v === 'open') await shell.openPath(dir);
		} catch {}
		return { dir };
	}

	function createWindow(): BrowserWindow {
		const win = secureWindow({
			...o.window,
			title: o.name,
			// started at sign-in: never shown, not even for a moment (a second window, from the tray, always is)
			show: !START_HIDDEN || !!state.win,
			icon: o.icon,
			pageUrl: pageUrl(),
			preload: PRELOAD
		});
		state.win = win;
		win.loadFile(o.pageFile()).catch((e: unknown) => {
			console.error(`the page didn't load: ${errorMessage(e)}`);
		});
		attach(win, {
			name: o.name,
			pageUrl: pageUrl(),
			icon: o.icon,
			startAtSignIn: startOption,
			danger: {
				home: homeDir,
				onGone: () => startOption.set(false),
				...(o.onWillQuit ? { beforeExit: o.onWillQuit } : {})
			}
		});
		extend('appdir', appFolder);
		// the X: "Close to the system tray" hides it; otherwise it quits, after "Ask before quitting" if that is on
		win.on('close', (e) => {
			if (!state.quitting && wantsTray()) {
				e.preventDefault();
				win.hide();
			} else if (!state.quitting && !okToQuit()) e.preventDefault();
		});
		win.on('closed', () => {
			if (state.win === win) state.win = null;
		});
		// started at sign-in: out of the way at once (in the tray when a tray switch is on, otherwise minimized)
		if (START_HIDDEN && !win.isVisible()) {
			win.once('ready-to-show', () => {
				tuck(win);
			});
		}
		return win;
	}

	function showWindow(): void {
		const w = state.win;
		if (!w || w.isDestroyed()) {
			createWindow();
			return;
		}
		if (w.isMinimized()) w.restore();
		w.show();
		w.focus();
	}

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

	// everything in ~/aGolden/<app> (Settings, Files, bin); the old settings folder is moved there once. First: the
	// single-instance claim below already writes into userData
	setupHome();
	noSpellcheck();
	textSizeKeys();
	// one copy at a time: a second one offers to show or force-close the open one
	if (!claim(app, o.name)) return false;
	app.setAppUserModelId(o.appId);
	o.registerCalls();
	app.on('second-instance', showWindow);
	// the tray switches and the window's last place are read before the window opens
	void app.whenReady().then(async () => {
		await prepare();
		createWindow();
	});
	app.on('window-all-closed', () => {
		app.quit();
	});
	app.on('before-quit', quit);
	const tidy = o.onWillQuit;
	if (tidy)
		app.on('will-quit', () => {
			tidy();
		});
	return true;
}
