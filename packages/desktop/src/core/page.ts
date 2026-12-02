import { state } from '../base/index.js';

/** Runs a line of JavaScript in the page, if the window is there; never throws. */
export function pageRun(js: string): Promise<unknown> {
	const win = state.win;
	if (!win || win.isDestroyed()) return Promise.resolve();
	return win.webContents.executeJavaScript(js).catch(() => {});
}

/** Tells the page the list of apps may have changed (window.hubRefresh, see apps/app-store/svelte-app/src/lib/host.ts). */
export const refreshPage = (): Promise<unknown> =>
	pageRun('window.hubRefresh&&window.hubRefresh()');
