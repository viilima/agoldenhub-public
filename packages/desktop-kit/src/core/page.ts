/** what pageRun needs of a window (a BrowserWindow is one) */
export interface PageWindow {
	isDestroyed(): boolean;
	webContents: { executeJavaScript(code: string): Promise<unknown> };
}

/**
 * Runs a line of JavaScript in the page shown by `win`, if the window is there; never throws (a page that is gone or
 * fails just doesn't answer). How the main process tells the page something: `window.someProgress?.(42)`.
 */
export function pageRun(win: PageWindow | null, js: string): Promise<unknown> {
	if (!win || win.isDestroyed()) return Promise.resolve();
	return win.webContents.executeJavaScript(js).catch(() => {});
}
