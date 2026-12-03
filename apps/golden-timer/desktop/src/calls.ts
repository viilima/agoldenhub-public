// What the page may ask the desktop app (window.HUBW.call, IPC channel `timer`): the contract is
// apps/golden-timer/svelte-app/docs/host-bridge.md. Only the page itself may call (isTrustedSender), through
// createRouter (own entries only, arguments a plain object, a failure becomes { error }).
import { app, type BrowserWindow, ipcMain, type Rectangle } from 'electron';
import {
	argBool,
	type CallTable,
	createRouter,
	isTrustedSender
} from '@agoldenhub/desktop-kit/base';

/** what the window looked like before an alarm raised it (null while not raised) */
interface Before {
	max: boolean;
	min: boolean;
	shown: boolean;
	bounds: Rectangle;
}
let before: Before | null = null;

/**
 * An alarm rings: the window comes up, maximized and on top of everything; when the ringing stops it goes back exactly
 * as it was (size, place, minimized, hidden in the tray).
 */
export function raise(win: BrowserWindow | null, on: boolean): void {
	if (!win || win.isDestroyed()) return;
	if (on && !before) {
		before = {
			max: win.isMaximized(),
			min: win.isMinimized(),
			shown: win.isVisible(),
			bounds: win.getNormalBounds()
		};
		win.show();
		if (win.isMinimized()) win.restore();
		win.maximize();
		win.setAlwaysOnTop(true, 'screen-saver');
		win.focus();
	} else if (!on && before) {
		const was = before;
		before = null;
		win.setAlwaysOnTop(false);
		if (!was.max) {
			win.unmaximize();
			win.setBounds(was.bounds);
		}
		if (was.min) win.minimize();
		if (!was.shown) win.hide();
	}
}

/** the call table; `getWindow` gives the main window (null before it opens) */
export function callTable(getWindow: () => BrowserWindow | null): CallTable {
	return {
		info: () => ({
			platform: process.platform,
			version: app.getVersion(),
			can: ['raise']
		}),
		raise: (args) => {
			raise(getWindow(), argBool(args, 'on'));
			return {};
		}
	};
}

/** the `timer` IPC channel: answers only the page at `pageUrl` */
export function registerCalls(pageUrl: string, getWindow: () => BrowserWindow | null): void {
	const route = createRouter(callTable(getWindow));
	ipcMain.handle('timer', (event, name: unknown, args: unknown) =>
		isTrustedSender(event, pageUrl) ? route(name, args) : { error: 'Not allowed' }
	);
}
