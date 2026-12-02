// The window: the kit's secure window around the page, its place and tray options (the kit's attach()), the X, and a
// --hidden start (Start with Windows / at sign-in) tucked away at once.
import { app, shell, type BrowserWindow } from 'electron';
import { mkdir } from 'node:fs/promises';
import {
	attach,
	close as wantsTray,
	extend,
	okToQuit,
	secureWindow,
	tuck
} from '@agoldenhub/desktop-kit/shell';
import { APP_NAME, errorMessage, ICON, PRELOAD, START_HIDDEN, state } from '../base/index.js';
import { homeDir, ownFile, startAtSignIn, startsAtSignIn } from '../platform/index.js';
import { pageFile, pageUrl, save } from '../core/index.js';

/** Start with Windows / at sign-in, for this app's own file (nothing to start without one) */
const startOption = {
	get: async (): Promise<boolean> => startsAtSignIn(await ownFile()),
	set: async (on: boolean): Promise<void> => {
		const file = await ownFile();
		if (file) await startAtSignIn(APP_NAME, file, on);
	}
};

/** "This app's folder" (~/aGolden/aGoldenNoise), with Open: where it keeps everything; none while run from source */
async function appFolder(v: unknown): Promise<{ dir: string }> {
	if (!app.isPackaged) return { dir: '' };
	const dir = homeDir();
	try {
		await mkdir(dir, { recursive: true });
		if (v === 'open') await shell.openPath(dir);
	} catch {}
	return { dir };
}

export function showWindow(): void {
	const w = state.win;
	if (!w || w.isDestroyed()) {
		createWindow();
		return;
	}
	if (w.isMinimized()) w.restore();
	w.show();
	w.focus();
}

export function createWindow(): BrowserWindow {
	const win = secureWindow({
		width: 480,
		height: 860,
		minWidth: 340,
		minHeight: 520,
		backgroundColor: '#14161a',
		title: APP_NAME,
		autoHideMenuBar: true,
		// started at sign-in: never shown, not even for a moment (a second window, from the tray, always is)
		show: !START_HIDDEN || !!state.win,
		icon: ICON,
		pageUrl: pageUrl(),
		preload: PRELOAD,
		webPreferences: {
			// the sound and the sleep timer keep going while the window is minimized or hidden
			backgroundThrottling: false,
			autoplayPolicy: 'no-user-gesture-required'
		}
	});
	state.win = win;
	win.loadFile(pageFile()).catch((e: unknown) => {
		console.error(`the page didn't load: ${errorMessage(e)}`);
	});
	attach(win, {
		name: APP_NAME,
		pageUrl: pageUrl(),
		icon: ICON,
		startAtSignIn: startOption,
		danger: {
			home: homeDir,
			onGone: () => startOption.set(false),
			// Reset / Uninstall exit without 'will-quit': a half-written sound file is deleted here
			beforeExit: save.abandonSync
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
