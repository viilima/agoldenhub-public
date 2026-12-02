/* "Where files are saved": the folder reports go to. The default is the app's own Files folder
 * (~/aGolden/aGoldenSpecs/Files, C:\Users\<you>\aGolden\aGoldenSpecs\Files); a folder the user picked is kept in
 * savedir.json in userData as { "dir": "<path>" } ('' for the default), the released app's file, which aGoldenHub also
 * reads when it uninstalls the app. A picked folder that is gone (a USB key pulled out) gives the default until it is
 * back. Updating from a version that saved elsewhere by default (Downloads\aGoldenSpecs, Documents\aGoldenSpecs…): that
 * folder stays in use while it has files, as the released app did.
 * Moving files along when the folder changes happens only from one of the app's own folders (the default, or an older
 * default): a folder the user picked may hold other files, so nothing is taken from it. */
import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import { errorCode, isRecord, readJsonSync, writeFileAtomic } from '../base/index.js';
import { homeDir } from '../platform/index.js';
import { below, samePath } from './files.js';

export const SAVEDIR_FILE = 'savedir.json';

export interface SaveDirPaths {
	/** the folder savedir.json is in (Electron's userData) */
	settings: () => string;
	/** the default folder */
	home: () => string;
	/** earlier versions' default folders, oldest last */
	legacy: () => string[];
}

/** what moveAll did */
export interface Moved {
	moved: number;
	failed: string[];
}

/** an absolute path to a folder that is there */
export const usable = (d: string): boolean => {
	try {
		return !!d && path.isAbsolute(d) && fs.statSync(d).isDirectory();
	} catch {
		return false;
	}
};

/** the files in a folder and its sub-folders: how many, how many bytes */
export function countFiles(d: string): { n: number; bytes: number } {
	let n = 0,
		bytes = 0;
	const walk = (p: string): void => {
		let es: fs.Dirent[];
		try {
			es = fs.readdirSync(p, { withFileTypes: true });
		} catch {
			return;
		}
		for (const e of es) {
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

/** `target`, or "name (2).ext", "(3)"… when something is already there */
function free(target: string): string {
	if (!fs.existsSync(target)) return target;
	const ext = path.extname(target),
		stem = target.slice(0, target.length - ext.length);
	for (let i = 2; ; i++) {
		const t = `${stem} (${i})${ext}`;
		if (!fs.existsSync(t)) return t;
	}
}

/** a rename; to another drive: a copy, then the original removed */
function moveOne(from: string, to: string): void {
	try {
		fs.renameSync(from, to);
		return;
	} catch (e) {
		if (errorCode(e) !== 'EXDEV') throw e;
	}
	fs.cpSync(from, to, {
		recursive: true,
		errorOnExist: true,
		force: false,
		preserveTimestamps: true
	});
	fs.rmSync(from, { recursive: true, force: true });
}

/**
 * Moves everything inside `from` into `to` (made when missing; a name already taken there gets " (2)"), then removes
 * `from` when it ends up empty. Nothing when they are the same folder, or `to` is inside `from`.
 */
export function moveAll(from: string, to: string): Moved {
	const out: Moved = { moved: 0, failed: [] };
	if (samePath(from, to)) return out;
	if (below(path.resolve(to), path.resolve(from))) {
		out.failed.push('(the new folder is inside the old one)');
		return out;
	}
	let names: string[];
	try {
		names = fs.readdirSync(from);
	} catch {
		return out;
	}
	fs.mkdirSync(to, { recursive: true });
	for (const name of names) {
		try {
			moveOne(path.join(from, name), free(path.join(to, name)));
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

/** The save folder of one app: `paths` says where things are (tests pass temporary folders). */
export function createSaveDir(paths: SaveDirPaths): {
	dir: () => string;
	custom: () => boolean;
	isOwn: (d: string) => boolean;
	choose: (to: string) => Promise<void>;
	reset: () => Promise<void>;
	forget: () => void;
} {
	/** the picked folder ('' for the default); null until savedir.json has been read */
	let chosen: string | null = null;
	const file = (): string => path.join(paths.settings(), SAVEDIR_FILE);

	const write = async (): Promise<void> => {
		await writeFileAtomic(file(), JSON.stringify({ dir: chosen ?? '' }));
	};

	/** savedir.json, read once; a broken or missing one is the default */
	function picked(): string {
		if (chosen !== null) return chosen;
		let read: unknown = null;
		try {
			read = readJsonSync(file());
		} catch {}
		const keptDir = isRecord(read) && typeof read.dir === 'string' ? read.dir : null;
		const kept = keptDir !== null;
		let now = keptDir ?? '';
		// updating from a version that saved elsewhere by default: that folder stays in use while it has files. Only when
		// no choice was ever kept: `{ "dir": "" }` is the user's own "use the default", which must last.
		if (!kept) {
			const old = paths
				.legacy()
				.find((d) => !samePath(d, paths.home()) && usable(d) && countFiles(d).n > 0);
			if (old) {
				now = old;
				chosen = now;
				void write().catch(() => {});
			}
		}
		chosen = now;
		return now;
	}

	const custom = (): boolean => usable(picked());
	const dir = (): string => (custom() ? picked() : paths.home());

	return {
		/** the folder in use now: the picked one while it is there, otherwise the default */
		dir,
		/** a picked folder is in use */
		custom,
		/** one of the app's own folders (the default or an older default, or a folder inside one): all of it is the app's */
		isOwn: (d) =>
			[paths.home(), ...paths.legacy()].some(
				(own) => samePath(d, own) || below(path.resolve(d), path.resolve(own))
			),
		/** use `to` from now on (picking the default is the same as reset); rejects when savedir.json can't be written */
		choose: async (to) => {
			picked();
			chosen = samePath(to, paths.home()) ? '' : to;
			await write();
		},
		/** back to the default */
		reset: async () => {
			picked();
			chosen = '';
			await write();
		},
		/** read savedir.json again next time (tests) */
		forget: () => {
			chosen = null;
		}
	};
}

const getPath = (name: 'downloads' | 'documents'): string => {
	try {
		return app.getPath(name);
	} catch {
		return '';
	}
};

/** aGoldenSpecs' save folder */
export const saveDir = createSaveDir({
	settings: () => app.getPath('userData'),
	home: () => path.join(homeDir(), 'Files'),
	legacy: () => {
		const name = 'aGoldenSpecs';
		const docs = getPath('documents');
		const downloads = getPath('downloads');
		return [
			// the released app's own default before ~/aGolden: Downloads\aGoldenSpecs
			downloads ? path.join(downloads, name) : '',
			process.platform === 'win32'
				? path.join(`${process.env['SystemDrive'] || 'C:'}\\`, 'aGolden', name, 'Files')
				: '',
			process.platform === 'win32' && docs ? path.join(docs, 'aGolden', name, 'Files') : '',
			docs ? path.join(docs, name) : ''
		].filter(Boolean);
	}
});
