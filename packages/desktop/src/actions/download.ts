// An app's release file for the hub: the kit's download (@agoldenhub/desktop-kit/core) with the GitHub headers, and
// its progress told to the page.
import { download as fetchTo } from '@agoldenhub/desktop-kit/core';
import { gh, pageRun } from '../core/index.js';

/** tells the page how far an install is (window.hubProgress, see apps/app-store/svelte-app/src/lib/components/hub/start.ts) */
function progress(key: string, pct: number, text: string): void {
	void pageRun(
		`window.hubProgress&&window.hubProgress(${JSON.stringify(key)},${pct},${JSON.stringify(text)})`
	);
}

/** Downloads `url` (app `key`'s release file) into `dest`, telling the page each new percent. */
const download = (key: string, url: string, dest: string): Promise<void> =>
	fetchTo(url, dest, {
		headers: gh('application/octet-stream'),
		onPercent: (pct) => {
			progress(key, pct, `Downloading… ${pct}%`);
		}
	});

export { download, progress };
