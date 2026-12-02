// What every aGolden window refuses, whatever page it shows: going anywhere but the page's own files, opening other
// windows, and any browser permission. Links to the web open in the system browser instead.
import { type BrowserWindow, shell } from 'electron';
import { errorMessage } from '@agoldenhub/types';
import { isInternalNavigation, isWebUrl } from './security.js';

/**
 * Call right after making the window, before loading the page.
 * @param pageUrl the page's own URL (file:// of the built page, or the http address servePage() answers)
 * @param onError told when a link couldn't be opened in the browser
 */
export function guardWindow(
	win: BrowserWindow,
	pageUrl: string,
	onError: (message: string) => void = () => {}
): void {
	win.webContents.setWindowOpenHandler(({ url }) => {
		if (isWebUrl(url))
			shell.openExternal(url).catch((e: unknown) => {
				onError(`open ${url}: ${errorMessage(e)}`);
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
}
