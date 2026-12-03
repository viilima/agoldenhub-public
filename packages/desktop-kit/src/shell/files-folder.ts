/* Settings → Where files are saved, on the tray-opt channel (`trayOpt({ __x: 'folder', v })`): `get` and `open` answer
 * { dir, custom }; `pick` asks for a folder, `reset` goes back to the default, each offering to move the files already
 * saved (only out of the app's own folders: core/files-folder.ts) and answering { dir, custom, moved, failed, left }.
 * Call filesFolder() once, after setupHome(), before the window opens; its dir() is the folder Save writes to. */
import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, dialog, shell } from 'electron';
import { homeDir } from '../platform/index.js';
import {
	count,
	isOwnFolder,
	moveAll,
	type FolderPlaces,
	type Moved,
	readChoice,
	sameDir,
	startFolder,
	usable,
	writeChoice
} from '../core/index.js';
import { extend } from './tray.js';

export interface FilesFolderOptions {
	/** where earlier versions of the app saved by default, newest first (they stay in use while they hold files) */
	older?: string[];
}

export interface FilesFolder {
	/** the folder in use now (made when it is missing) */
	dir(): string;
}

type Answer = { dir: string; custom: boolean } & Partial<Moved> & { left?: number };

/** the questions sit on the app's window, as the Danger zone's do */
const appWindow = () => BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];

const mb = (bytes: number): string =>
	bytes >= 1048576 ? ` (${(bytes / 1048576).toFixed(bytes >= 104857600 ? 0 : 1)} MB)` : '';

/** asks whether the files in `from` come along to `to`, then moves them */
async function offerMove(
	from: string,
	to: string,
	places: FolderPlaces
): Promise<Moved & { left?: number }> {
	if (!from || sameDir(from, to) || !isOwnFolder(from, places)) return { moved: 0, failed: [] };
	const c = count(from);
	if (!c.n) return { moved: 0, failed: [] };
	const many = c.n > 1;
	const ask: Electron.MessageBoxOptions = {
		type: 'question',
		noLink: true,
		defaultId: 0,
		cancelId: 1,
		title: 'Move the files too?',
		message: many
			? `Move the ${c.n} files already saved${mb(c.bytes)} to the new folder?`
			: `Move the file already saved${mb(c.bytes)} to the new folder?`,
		detail: `From: ${from}\nTo: ${to}\n\nNot moving them leaves them where they are; only new files go to the new folder.`,
		buttons: many ? ['Move them', 'Leave them where they are'] : ['Move it', 'Leave it where it is']
	};
	const win = appWindow();
	const r = await (win ? dialog.showMessageBox(win, ask) : dialog.showMessageBox(ask));
	if (r.response !== 0) return { moved: 0, failed: [], left: c.n };
	return moveAll(from, to);
}

export function filesFolder(o: FilesFolderOptions = {}): FilesFolder {
	const userData = app.getPath('userData');
	const places: FolderPlaces = { own: path.join(homeDir(), 'Files'), older: o.older ?? [] };
	let now = startFolder(userData, places);
	const custom = (): boolean => !sameDir(now, places.own);
	const choose = (d: string): void => {
		now = d;
		writeChoice(userData, custom() ? d : '');
	};
	const dir = (): string => {
		// a chosen folder that went away (a USB key taken out): the default until it is back
		const d = usable(now) || !readChoice(userData) ? now : places.own;
		try {
			fs.mkdirSync(d, { recursive: true });
		} catch {}
		return d;
	};

	extend('folder', async (v): Promise<Answer> => {
		const win = appWindow();
		const was = dir();
		if (v === 'pick') {
			const opts: Electron.OpenDialogOptions = {
				title: 'Where should files be saved?',
				defaultPath: was,
				buttonLabel: 'Save files here',
				properties: ['openDirectory', 'createDirectory']
			};
			const r = await (win ? dialog.showOpenDialog(win, opts) : dialog.showOpenDialog(opts));
			const to = r.filePaths[0];
			if (r.canceled || !to) return { dir: was, custom: custom() };
			const m = await offerMove(was, to, places);
			choose(to);
			return { dir: dir(), custom: custom(), ...m };
		}
		if (v === 'reset') {
			if (!custom()) return { dir: was, custom: false };
			const m = await offerMove(was, places.own, places);
			choose(places.own);
			return { dir: dir(), custom: false, ...m };
		}
		if (v === 'open') await shell.openPath(was).catch(() => '');
		return { dir: was, custom: custom() };
	});
	return { dir };
}
