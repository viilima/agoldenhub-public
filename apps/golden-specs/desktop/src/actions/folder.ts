/* Changing where reports are saved (Settings → Where files are saved): the native folder picker, then, when the
 * folder in use is one of the app's own and has files, the native "move them too?" question. */
import { BrowserWindow, dialog } from 'electron';
import { state } from '../base/index.js';
import path from 'node:path';
import { countFiles, moveAll, samePath, saveDir } from '../core/index.js';

type Folder = { dir: string; custom: boolean };
/** `moved`: how many files came along; `failed`: how many couldn't (they stay where they were) */
export type FolderAnswer =
	(Folder & { moved: number; failed: number }) | { cancelled: true } | { error: string };

/** the window the native dialogs belong to */
const parent = () =>
	state.win && !state.win.isDestroyed() ? state.win : BrowserWindow.getFocusedWindow();

/** where reports go now */
export const folderNow = (): Folder => ({ dir: saveDir.dir(), custom: saveDir.custom() });

/** "1.4 MB" in brackets, or nothing under 1 MB */
const megabytes = (bytes: number): string =>
	bytes >= 1048576 ? ` (${(bytes / 1048576).toFixed(bytes >= 104857600 ? 0 : 1)} MB)` : '';

/**
 * Asks whether the files in `from` come along to `to`, and moves them on a yes. Asked only when `from` is one of the
 * app's own folders and has files: from a folder the user picked nothing moves (other files may be there).
 * Not asked when `to` is inside `from` (its files can't move into themselves).
 * @returns how many moved, how many couldn't
 */
export async function offerMove(
	from: string,
	to: string
): Promise<{ moved: number; failed: number }> {
	const none = { moved: 0, failed: 0 };
	if (samePath(from, to) || !saveDir.isOwn(from)) return none;
	const inside = path.relative(path.resolve(from), path.resolve(to));
	if (inside && !inside.startsWith('..') && !path.isAbsolute(inside)) return none;
	const { n, bytes } = countFiles(from);
	if (!n) return none;
	const options: Electron.MessageBoxOptions = {
		type: 'question',
		noLink: true,
		defaultId: 0,
		cancelId: 1,
		title: 'Move the files too?',
		message:
			n > 1
				? `Move the ${n} files already saved${megabytes(bytes)} to the new folder?`
				: `Move the file already saved${megabytes(bytes)} to the new folder?`,
		detail: `From: ${from}\nTo: ${to}\n\nNot moving them leaves them where they are; only new files go to the new folder.`,
		buttons:
			n > 1 ? ['Move them', 'Leave them where they are'] : ['Move it', 'Leave it where it is']
	};
	const w = parent();
	const r = await (w ? dialog.showMessageBox(w, options) : dialog.showMessageBox(options));
	if (r.response !== 0) return none;
	const done = moveAll(from, to);
	return { moved: done.moved, failed: done.failed.length };
}

/** saveDirPick: the folder picker, then the move question; `picker` when the picker can't open, `write` when the choice can't be kept */
export async function pickFolder(): Promise<FolderAnswer> {
	const now = saveDir.dir();
	let to: string | undefined;
	try {
		const options: Electron.OpenDialogOptions = {
			title: 'Where should files be saved?',
			defaultPath: now,
			buttonLabel: 'Save files here',
			properties: ['openDirectory', 'createDirectory']
		};
		const w = parent();
		const r = await (w ? dialog.showOpenDialog(w, options) : dialog.showOpenDialog(options));
		to = r.canceled ? undefined : r.filePaths[0];
	} catch {
		return { error: 'picker' };
	}
	if (!to) return { cancelled: true };
	// the choice is kept first: files are never moved to a folder the app then doesn't use
	try {
		await saveDir.choose(to);
	} catch {
		return { error: 'write' };
	}
	return { ...folderNow(), ...(await offerMove(now, to)) };
}

/** saveDirReset: back to the default folder (with the same question when the folder in use is an older default) */
export async function resetFolder(): Promise<FolderAnswer> {
	if (!saveDir.custom()) return { ...folderNow(), moved: 0, failed: 0 };
	const now = saveDir.dir();
	try {
		await saveDir.reset();
	} catch {
		return { error: 'write' };
	}
	return { ...folderNow(), ...(await offerMove(now, saveDir.dir())) };
}
