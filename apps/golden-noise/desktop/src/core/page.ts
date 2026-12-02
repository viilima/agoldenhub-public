// The page: where the shells put it (page/ in the app's own folder, copied from apps/golden-noise/svelte-app/build by
// their scripts/copy-page.mjs), and the main process telling it something.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { app } from 'electron';
import { pageRun } from '@agoldenhub/desktop-kit/core';
import { state } from '../base/index.js';

/** page/index.html in the app's own folder (the asar when packaged) */
export const pageFile = (): string => path.join(app.getAppPath(), 'page', 'index.html');
/** the same as a URL: the only sender the IPC channels answer */
export const pageUrl = (): string => pathToFileURL(pageFile()).href;

/** runs `window.<fn>(<n>)` in the page, if the window and the function are there (saveProgress, updateProgress) */
export const tellPage = (fn: 'saveProgress' | 'updateProgress', n: number): Promise<unknown> =>
	pageRun(state.win, `window.${fn}&&window.${fn}(${Math.round(n)})`);
