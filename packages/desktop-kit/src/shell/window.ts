/* The page's window, made safe the same way in every app: the page gets no Node and no Electron (only the preload's
 * bridge), may only go to its own files, opens web links in the system browser, and is refused every browser
 * permission (camera, location, notifications…). The app adds its size, title and icon, loads the page and attaches the
 * tray options (tray.ts). */
import { BrowserWindow, shell } from 'electron';
import type { BrowserWindowConstructorOptions, WebPreferences } from 'electron';
import { errorMessage, isInternalNavigation, isWebUrl } from '../base/index.js';

/** what can't be changed: the security settings come from here */
type FixedPreferences = 'preload' | 'contextIsolation' | 'nodeIntegration' | 'sandbox';

export interface SecureWindowOptions extends Omit<
	BrowserWindowConstructorOptions,
	'webPreferences'
> {
	/** the page's URL (file://…/index.html, or the http address core/serve.ts answers): navigation never leaves its folder */
	pageUrl: string;
	/** the preload's file: the page's only bridge */
	preload: string;
	/** any other web preferences (background throttling, autoplay…) */
	webPreferences?: Omit<WebPreferences, FixedPreferences>;
	/** told when a web link couldn't be handed to the system browser */
	onError?: (message: string) => void;
}

/** A new BrowserWindow for the page, with every guard in place (nothing is loaded yet). */
export function secureWindow(options: SecureWindowOptions): BrowserWindow {
	const { pageUrl, preload, webPreferences, onError, ...windowOptions } = options;
	const win = new BrowserWindow({
		...windowOptions,
		webPreferences: {
			...webPreferences,
			preload,
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: true
		}
	});
	win.webContents.setWindowOpenHandler(({ url }) => {
		if (isWebUrl(url))
			shell.openExternal(url).catch((e: unknown) => {
				onError?.(`open ${url}: ${errorMessage(e)}`);
			});
		return { action: 'deny' };
	});
	// the page may only go to its own files: in the window, in any frame inside it, and through a redirect
	const stay = (e: { preventDefault: () => void }, url: string): void => {
		if (!isInternalNavigation(url, pageUrl)) e.preventDefault();
	};
	win.webContents.on('will-navigate', (e, url) => {
		stay(e, url);
	});
	win.webContents.on('will-frame-navigate', (e) => {
		stay(e, e.url);
	});
	win.webContents.on('will-redirect', (e, url) => {
		stay(e, url);
	});
	// the page asks for nothing the browser could grant (camera, location, notifications…): every ask is refused
	win.webContents.session.setPermissionRequestHandler((_wc, _perm, answer) => {
		answer(false);
	});
	win.webContents.session.setPermissionCheckHandler(() => false);
	return win;
}
