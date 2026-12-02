// What the log page's buttons do: change entries through `timerLog`, categories through `categories`, and say what
// happened. Plus the midnight archive, started once by startLog().
import { cryptoRandom } from '@agoldenhub/types';
import { on } from 'svelte/events';
import { categories, isDone, timerLog } from '#lib/state/index.js';
import { logView } from './logView.svelte.js';
import {
	addCategory,
	archived,
	autoArchived,
	csvOf,
	dueForArchive,
	knownCats,
	newCategoryId,
	recolorCategory,
	renameCategory,
	restored,
	withCategory,
	withoutKeep
} from './model.js';
import { ARCHIVE_CHECK_MS } from './presets.js';
import { texts } from './texts.js';

const nameOf = (cat: string): string => categories.byId(cat).name;

/** finished entries due since their midnight go to the archive; returns how many moved */
export function autoArchive(now = Date.now()): number {
	const due = timerLog.entries.filter((e) => dueForArchive(e, now)).length;
	if (due) timerLog.editAll((e) => autoArchived(e, now));
	return due;
}

/**
 * Once, at start: entries an older app marked `keep` count as restored now, then the midnight archive runs, and again
 * every minute while the page shows (and when it shows again). Returns what stops it.
 */
export function startLog(): () => void {
	const now = Date.now();
	if (timerLog.entries.some((e) => 'keep' in e)) timerLog.editAll((e) => withoutKeep(e, now));
	autoArchive(now);
	const check = (): void => {
		if (!document.hidden) autoArchive();
	};
	const interval = setInterval(check, ARCHIVE_CHECK_MS);
	const stop = on(document, 'visibilitychange', check);
	return () => {
		clearInterval(interval);
		stop();
	};
}

export function archiveAllFinished(): void {
	const n = timerLog.entries.filter((e) => isDone(e) && !e.archived).length;
	if (n) timerLog.editAll(archived);
	logView.say(n ? texts.archivedN(n) : texts.nothingToArchive);
}

export function deleteArchived(): void {
	const n = timerLog.entries.filter((e) => e.archived).length;
	timerLog.editAll((e) => (e.archived ? null : e));
	logView.say(texts.deletedArchivedN(n));
}

export function archiveEntry(id: string): void {
	timerLog.edit(id, archived);
	logView.say(texts.archivedOne);
}

export function restoreEntry(id: string, now = Date.now()): void {
	timerLog.edit(id, (e) => restored(e, now));
	logView.say(texts.restoredOne);
}

export function deleteEntry(id: string): void {
	timerLog.editAll((e) => (e.id === id ? null : e));
	logView.say(texts.deletedOne);
}

/** another category for an entry, which is named after it (unless it is Custom) */
export function setEntryCategory(id: string, cat: string): void {
	const category = categories.list.find((c) => c.id === cat);
	if (category) timerLog.edit(id, (e) => (e.cat === cat ? e : withCategory(e, category)));
}

export function setEntryNote(id: string, notes: string): void {
	timerLog.edit(id, (e) => (e.notes === notes ? e : { ...e, notes }));
}

/** the whole log as CSV */
export const logCsv = (): string => csvOf(timerLog.entries, nameOf);

/** adds a category; false when the name is empty or taken */
export function addNewCategory(name: string, now = Date.now(), random = cryptoRandom): boolean {
	const list = addCategory(categories.list, name, newCategoryId(now, random));
	if (list) categories.set(list);
	return list !== null;
}

/** renames a category; false (nothing changed) when the name is empty */
export function renameCategoryTo(id: string, name: string): boolean {
	const list = renameCategory(categories.list, id, name);
	if (list) categories.set(list);
	return list !== null;
}

export function nextCategoryColor(id: string): void {
	categories.set(recolorCategory(categories.list, id));
}

/** deletes a category: entries and presets still naming it read as Custom; the filter forgets it */
export function deleteCategory(id: string): void {
	categories.set(categories.list.filter((c) => c.id !== id));
	if (logView.cats.includes(id)) logView.setCats(knownCats(logView.cats, categories.list));
}
