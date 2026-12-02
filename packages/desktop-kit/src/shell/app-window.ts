/* An aGolden app's one window, the way every app with its own folder (~/aGolden/<app>) has it: secureWindow() around
 * the page, the window and tray options with Start at sign-in for the app's own file and the Danger zone on its folder
 * (attach), "This app's folder" (appdir), the X (to the tray, or Quit after "Ask before quitting"), and a --hidden start
 * (Start with Windows / at sign-in) tucked away at once. Moved from aGoldenNoise's main process. */
import { mkdir } from 'node:fs/promises';
import { app, shell, type BrowserWindow } from 'electron';
import { errorMessage, PRELOAD, START_HIDDEN } from '../base/index.js';
import { homeDir, startAtSignIn, startsAtSignIn } from '../platform/index.js';
import { attach, close as wantsTray, extend, okToQuit, tuck } from './tray.js';
import { secureWindow, type SecureWindowOptions } from './window.js';

export interface AppWindowOptions {
	/** the app's name: window title, questions, Start at sign-in */
	name: string;
	/** the window and tray icon */
	icon: string;
	/** page/index.html, and the same as a URL (the only sender the channels answer) */
	pageFile: () => string;
	pageUrl: () => string;
	/** the app's own .exe / AppImage ('' when run from source): what Start at sign-in starts */
	ownFile: () => Promise<string>;
	/** what several files of the app share: the window, and whether it is quitting */
	state: { win: BrowserWindow | null; quitting: boolean };
	size: { width: number; height: number; minWidth: number; minHeight: number };
	/** what the app adds (secureWindow keeps the page's guards: no Node, isolated, sandboxed, the kit's preload) */
	webPreferences?: SecureWindowOptions['webPreferences'];
	/** Reset / Uninstall exit without 'will-quit': what must be tidied first */
	beforeExit?: () => void;
	/** the window has closed */
	onClosed?: () => void;
}

export interface AppWindow {
	create(): BrowserWindow;
	/** brings the window forward (from the tray, or a second copy started), making it again if it was closed */
	show(): void;
}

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

export function appWindow(o: AppWindowOptions): AppWindow {
	const { state } = o;
	/** Start with Windows / at sign-in, for this app's own file (nothing to start without one) */
	const startOption = {
		get: async (): Promise<boolean> => startsAtSignIn(await o.ownFile()),
		set: async (on: boolean): Promise<void> => {
			const file = await o.ownFile();
			if (file) await startAtSignIn(o.name, file, on);
		}
	};

	function create(): BrowserWindow {
		const win = secureWindow({
			...o.size,
			backgroundColor: '#14161a',
			title: o.name,
			autoHideMenuBar: true,
			// started at sign-in: never shown, not even for a moment (a second window, from the tray, always is)
			show: !START_HIDDEN || !!state.win,
			icon: o.icon,
			pageUrl: o.pageUrl(),
			preload: PRELOAD,
			...(o.webPreferences ? { webPreferences: o.webPreferences } : {})
		});
		state.win = win;
		win.loadFile(o.pageFile()).catch((e: unknown) => {
			console.error(`the page didn't load: ${errorMessage(e)}`);
		});
		attach(win, {
			name: o.name,
			pageUrl: o.pageUrl(),
			icon: o.icon,
			startAtSignIn: startOption,
			danger: {
				home: homeDir,
				onGone: () => startOption.set(false),
				...(o.beforeExit ? { beforeExit: o.beforeExit } : {})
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
			o.onClosed?.();
		});
		// started at sign-in: out of the way at once (in the tray when a tray switch is on, otherwise minimized)
		if (START_HIDDEN && !win.isVisible()) {
			win.once('ready-to-show', () => {
				tuck(win);
			});
		}
		return win;
	}

	function show(): void {
		const w = state.win;
		if (!w || w.isDestroyed()) {
			create();
			return;
		}
		if (w.isMinimized()) w.restore();
		w.show();
		w.focus();
	}

	return { create, show };
}
