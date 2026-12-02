// What the copies' buttons do: save (through the desktop app), show the saved file, change the order.
import { errorMessage } from '@agoldenhub/types';
import { call, hasHost } from '#lib/bridge.js';
import { options } from '#lib/components/options/index.js';
import { fileName, type Found } from '#lib/match/index.js';
import { toast } from '#lib/state/index.js';
import { grab, savedFileOf } from '../answers.js';
import { find } from '../state.svelte.js';
import { texts as searchTexts } from '../search/texts.js';
import type { SavedFile } from '../types.js';
import { SAVE_FAILED_MS, SAVE_GRAB_MAX, SAVED_MS, SAVING_MS } from './data.js';
import { baseName, folderOf } from './model.js';
import { texts } from './texts.js';

/** The desktop app downloads it; when the site refuses that, the copy is fetched the way it was found (with the page
 *  as referer) and handed over. `quiet`: no "Saving…" (the save at the end of a search). */
export async function save(r: Found, quiet = false): Promise<void> {
	if (!hasHost()) {
		toast.show(searchTexts.needsApp);
		return;
	}
	if (!quiet) toast.show(texts.saving, SAVING_MS);
	const name = fileName(r);
	let file: SavedFile | null = null;
	let why = '';
	try {
		file = savedFileOf(
			await call('saveUrl', { url: r.url, name, ...(r.page ? { referer: r.page } : {}) })
		);
	} catch {
		const g = await grab({ url: r.url, max: SAVE_GRAB_MAX, referer: r.page });
		if (g.ok) {
			try {
				file = savedFileOf(await call('saveData', { bytes: g.bytes, name }));
			} catch (e) {
				why = errorMessage(e);
			}
		}
	}
	if (!file) {
		toast.show(texts.saveFailed(why || texts.refusedDownload), SAVE_FAILED_MS);
		return;
	}
	find.markSaved(r.url, file);
	toast.show(texts.savedAs(file.name || baseName(file.path), folderOf(file.path)), SAVED_MS);
}

/** Shows a saved copy in its folder. */
export function showSaved(file: SavedFile): void {
	void call('showPath', { path: file.path }).catch(() => undefined);
}

/** Biggest first ↔ closest match first (kept in Settings). */
export function toggleSort(): void {
	options.setSort(options.current.sort === 'match' ? 'size' : 'match');
}
