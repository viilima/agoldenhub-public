/* "Where files are saved": the folder an aGolden app saves its files in. The default is the app's own Files folder
 * (~/aGolden/<app>/Files); the user's choice is kept in `savedir.json` ({ dir }) in userData, the place aGoldenHub
 * reads it from. When the folder changes, the files already saved can move along, but only out of one of the app's own
 * folders: a folder the user picked may hold other files, so nothing moves out of it. An app updating from a version
 * that saved elsewhere by default keeps that folder while it still has files (nothing moves by itself).
 * The disk side only; the questions and the tray-opt channel are shell/files-folder.ts. */
import fs from 'node:fs';
import path from 'node:path';
import { asString, isRecord, prop } from '../base/index.js';

export const SAVEDIR_FILE = 'savedir.json';

/** the same folder, whatever the case on Windows */
const key = (d: string): string =>
	process.platform === 'win32' ? path.resolve(d).toLowerCase() : path.resolve(d);
export const sameDir = (a: string, b: string): boolean => key(a) === key(b);
/** `d` is `parent` or inside it */
export const within = (d: string, parent: string): boolean =>
	sameDir(d, parent) || key(d).startsWith(key(parent) + path.sep);

/** an absolute path to a folder that is there */
export function usable(d: string): boolean {
	try {
		return !!d && path.isAbsolute(d) && fs.statSync(d).isDirectory();
	} catch {
		return false;
	}
}

/** the folder the user chose ('' for none), from `savedir.json` in `userData` */
export function readChoice(userData: string): string {
	try {
		const j: unknown = JSON.parse(fs.readFileSync(path.join(userData, SAVEDIR_FILE), 'utf8'));
		return isRecord(j) ? asString(prop(j, 'dir')) : '';
	} catch {
		return '';
	}
}

export function writeChoice(userData: string, dir: string): void {
	try {
		fs.mkdirSync(userData, { recursive: true });
		fs.writeFileSync(path.join(userData, SAVEDIR_FILE), JSON.stringify({ dir }));
	} catch {}
}

/** the files in a folder and its sub-folders, and their bytes */
export function count(d: string): { n: number; bytes: number } {
	let n = 0,
		bytes = 0;
	const walk = (p: string): void => {
		let list: fs.Dirent[];
		try {
			list = fs.readdirSync(p, { withFileTypes: true });
		} catch {
			return;
		}
		for (const e of list) {
			const q = path.join(p, e.name);
			if (e.isDirectory()) walk(q);
			else if (e.isFile()) {
				n++;
				try {
					bytes += fs.statSync(q).size;
				} catch {}
			}
		}
	};
	walk(d);
	return { n, bytes };
}

/** `target`, or `name (2).ext`, `name (3).ext`… when it is taken */
export function freePath(target: string): string {
	if (!fs.existsSync(target)) return target;
	const ext = path.extname(target),
		stem = target.slice(0, target.length - ext.length);
	for (let i = 2; ; i++) {
		const t = `${stem} (${i})${ext}`;
		if (!fs.existsSync(t)) return t;
	}
}

function moveOne(from: string, to: string): void {
	try {
		fs.renameSync(from, to);
		return;
	} catch (e) {
		if (!isRecord(e) || e.code !== 'EXDEV') throw e;
	}
	// another drive: copy, then remove; a copy that fails halfway is taken back, so nothing shows twice
	try {
		fs.cpSync(from, to, {
			recursive: true,
			errorOnExist: true,
			force: false,
			preserveTimestamps: true
		});
	} catch (e) {
		fs.rmSync(to, { recursive: true, force: true });
		throw e;
	}
	fs.rmSync(from, { recursive: true, force: true });
}

export interface Moved {
	moved: number;
	/** the names that couldn't move */
	failed: string[];
}

/** Moves everything inside `from` into `to` (a name taken there gets " (2)"); `from` is removed if it ends up empty. */
export function moveAll(from: string, to: string): Moved {
	const out: Moved = { moved: 0, failed: [] };
	if (!from || !to || sameDir(from, to)) return out;
	if (within(to, from)) return { moved: 0, failed: ['(the new folder is inside the old one)'] };
	let list: string[];
	try {
		list = fs.readdirSync(from);
	} catch {
		return out;
	}
	try {
		fs.mkdirSync(to, { recursive: true });
	} catch {
		return { moved: 0, failed: ["(the new folder can't be made)"] };
	}
	for (const name of list) {
		try {
			moveOne(path.join(from, name), freePath(path.join(to, name)));
			out.moved++;
		} catch {
			out.failed.push(name);
		}
	}
	try {
		if (!fs.readdirSync(from).length) fs.rmdirSync(from);
	} catch {}
	return out;
}

export interface FolderPlaces {
	/** the app's own Files folder (~/aGolden/<app>/Files) */
	own: string;
	/** where earlier versions saved by default (Downloads\<app>, Documents\<app>…), newest first */
	older: string[];
}

/** one of the app's own folders (its Files folder, or an earlier default): everything in it is the app's */
export const isOwnFolder = (d: string, places: FolderPlaces): boolean =>
	within(d, places.own) || places.older.some((o) => sameDir(o, d));

/**
 * The folder in use at start: the user's choice (also while it is missing); otherwise an earlier default that still has files
 * (it becomes the choice, so it stays in use); otherwise the app's own Files folder. Empty earlier defaults are
 * removed.
 */
export function startFolder(userData: string, places: FolderPlaces): string {
	// a chosen folder that is missing now (a USB key taken out) stays the choice: dir() falls back meanwhile
	const chosen = readChoice(userData);
	if (chosen) return chosen;
	for (const old of places.older) {
		if (sameDir(old, places.own) || !usable(old)) continue;
		if (count(old).n) {
			writeChoice(userData, old);
			return old;
		}
		try {
			fs.rmdirSync(old);
		} catch {}
	}
	return places.own;
}
