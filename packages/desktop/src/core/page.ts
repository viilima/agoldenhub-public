import { pageRun as runIn } from '@agoldenhub/desktop-kit/core';
import { state } from '../base/index.js';

/** Runs a line of JavaScript in the page, if the window is there; never throws. */
export const pageRun = (js: string): Promise<unknown> => runIn(state.win, js);

/** Tells the page the list of apps may have changed (window.hubRefresh, see apps/app-store/svelte-app/src/lib/host.ts). */
export const refreshPage = (): Promise<unknown> =>
	pageRun('window.hubRefresh&&window.hubRefresh()');
