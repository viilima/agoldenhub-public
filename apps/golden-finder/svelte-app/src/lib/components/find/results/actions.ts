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
import { baseName, folderOf, saveProblemOf, worthRefetching } from './model.js';
import { texts } from './texts.js';

/** The answer of a save call: the file, or the desktop app's error code ('' when it named no file). */
async function saved(name: string, args: Record<string, unknown>): Promise<SavedFile | string> {
	try {
		return savedFileOf(await call(name, args)) ?? '';
	} catch (e) {
		return errorMessage(e);
	}
}

/** Saves a copy through the desktop app; when the site refuses the download (or can't be reached), it is fetched the
 *  way it was found (with the page as referer) and handed over. `quiet`: no "Saving…" (the save at the end of a
 *  search). Once per copy: nothing while it is being saved or once it is. */
export async function save(r: Found, quiet = false): Promise<void> {
	if (!hasHost()) {
		toast.show(searchTexts.needsApp);
		return;
	}
	if (find.saving[r.url] || find.saved[r.url]) return;
	const input = find.input;
	find.setSaving(r.url, true);
	try {
		if (!quiet) toast.show(texts.saving, SAVING_MS);
		const name = fileName(r);
		let file = await saved('saveUrl', { url: r.url, name, ...(r.page ? { referer: r.page } : {}) });
		if (typeof file === 'string' && worthRefetching(file)) {
			const g = await grab({ url: r.url, max: SAVE_GRAB_MAX, referer: r.page });
			if (g.ok) file = await saved('saveData', { bytes: g.bytes, name });
		}
		if (typeof file === 'string') {
			toast.show(texts.saveFailed(texts.problem(saveProblemOf(file))), SAVE_FAILED_MS);
			return;
		}
		// the picture changed meanwhile: the file is saved, but its copy is no longer on screen
		if (find.input === input) find.markSaved(r.url, file);
		toast.show(texts.savedAs(file.name || baseName(file.path), folderOf(file.path)), SAVED_MS);
	} finally {
		if (find.input === input) find.setSaving(r.url, false);
	}
}

/** Shows a saved copy in its folder. */
export function showSaved(file: SavedFile): void {
	void call('showPath', { path: file.path }).catch(() => undefined);
}

/** Biggest first ↔ closest match first (kept in Settings). */
export function toggleSort(): void {
	options.setSort(options.current.sort === 'match' ? 'size' : 'match');
}
