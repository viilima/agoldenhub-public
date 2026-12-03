/* Where an aGolden app keeps everything: C:\Users\<you>\aGolden\<app> on Windows, ~/aGolden/<app> on Linux.
 *   <app>/Settings   Electron's userData: the app's settings, and the caches and logs Chromium keeps beside them
 *   <app>/Files      what the app saves for you (unless you picked another folder)
 *   <app>/bin        helper programs it needs
 * Nothing depends on where the .exe / AppImage itself sits: it runs from any folder and can be moved any time.
 * <app> is the app's plain name (app.getName() without " Private"; or the name the app passes), the same for every copy.
 * The first time, the settings folder the app used before (%APPDATA%\<name> on Windows, ~/.config/<name> on Linux) is
 * copied here, the copy is checked file by file (by size, or byte for byte with `bytes`), and only then is the old
 * folder removed. If anything goes wrong the old folder stays and is used for this run; with `clear` the half copy is
 * cleared, so the move is tried again next time.
 * Call setupHome() first thing in start(), before anything reads userData (the single-instance claim does). Synchronous
 * on purpose: userData has to be set before Electron is ready. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app } from 'electron';

/** rebuilt by Chromium by itself, and the lock files of the copy that was running: not copied */
export const SKIP = new Set([
	'Cache',
	'Code Cache',
	'GPUCache',
	'DawnCache',
	'DawnGraphiteCache',
	'DawnWebGPUCache',
	'GrShaderCache',
	'ShaderCache',
	'Crashpad',
	'SingletonLock',
	'SingletonCookie',
	'SingletonSocket',
	'lockfile',
	'LOCK',
	'running.json'
]);
/** written into the new folder once the move is done: the move is never tried twice */
export const NOTE = 'moved-from.txt';

/** the app's plain name for its folder: the same for your own copy and any other copy */
export const homeName = (): string => app.getName().replace(/ Private$/, '');

/** C:\Users\<you>\aGolden (or Documents\aGolden when that can't be made), ~/aGolden on Linux */
export function homeBase(): string {
	const c = path.join(os.homedir(), 'aGolden');
	if (process.platform !== 'win32') return c;
	try {
		fs.mkdirSync(c, { recursive: true });
		fs.accessSync(c, fs.constants.W_OK);
		return c;
	} catch {}
	try {
		return path.join(app.getPath('documents'), 'aGolden');
	} catch {
		return c;
	}
}

let root = '';
/** C:\Users\<you>\aGolden\<app> */
export const homeDir = (): string => (root ||= path.join(homeBase(), homeName()));

/** every file under a folder (relative path → size), the skipped ones left out */
export function listFiles(d: string): Map<string, number> {
	const out = new Map<string, number>();
	const walk = (p: string, rel: string): void => {
		let es: fs.Dirent[];
		try {
			es = fs.readdirSync(p, { withFileTypes: true });
		} catch {
			return;
		}
		for (const e of es) {
			if (SKIP.has(e.name)) continue;
			const q = path.join(p, e.name),
				r = rel ? `${rel}/${e.name}` : e.name;
			if (e.isDirectory()) walk(q, r);
			else if (e.isFile()) {
				try {
					out.set(r, fs.statSync(q).size);
				} catch {}
			}
		}
	};
	walk(d, '');
	return out;
}
/** nothing in it but what isn't copied (or no folder at all) */
const empty = (d: string): boolean => {
	try {
		return !fs.readdirSync(d).some((n) => n !== NOTE && !SKIP.has(n));
	} catch {
		return true;
	}
};

/** the two files hold the same bytes (also false when either can't be read) */
function sameBytes(a: string, b: string): boolean {
	try {
		return fs.readFileSync(a).equals(fs.readFileSync(b));
	} catch {
		return false;
	}
}
const same = (a: string, b: string): boolean =>
	path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();

/** how setupHome() / moveInto() check and undo a move */
export interface MoveOptions {
	/** every copied file is also compared byte for byte, not only by its size */
	bytes?: boolean;
	/** a copy that fails half way is cleared from `now`, so the next start tries the move again */
	clear?: boolean;
	/** the time written into the note */
	at?: Date;
}

/**
 * Moves what is in an older folder into `now` once, and says which folder to use this run: `now`, or the older one
 * when its copy failed (tried again next start when `clear`), or '' when `now` can't even be made. A folder is moved
 * only into an empty `now` that has no note yet: copied (caches left out), checked, noted, and only then removed.
 * @param olds the folders the app used before, first one first
 */
export function moveInto(olds: readonly string[], now: string, o: MoveOptions = {}): string {
	let use = now;
	try {
		fs.mkdirSync(now, { recursive: true });
		for (const old of olds) {
			if (!old || same(old, now) || !fs.existsSync(old) || empty(old)) continue;
			// already moved once, or the new folder is in use already: the old folder is left as it is
			if (!empty(now) || fs.existsSync(path.join(now, NOTE))) continue;
			try {
				fs.cpSync(old, now, {
					recursive: true,
					force: true,
					preserveTimestamps: true,
					filter: (src) => !SKIP.has(path.basename(src))
				});
				const a = listFiles(old),
					b = listFiles(now);
				const copied = ([f, size]: [string, number]): boolean =>
					b.get(f) === size && (!o.bytes || sameBytes(path.join(old, f), path.join(now, f)));
				if (![...a].every(copied)) throw new Error("the copy didn't match");
				fs.writeFileSync(
					path.join(now, NOTE),
					`Moved here from ${old} on ${(o.at ?? new Date()).toISOString()}\r\n`
				);
				// only after a good copy
				try {
					fs.rmSync(old, { recursive: true, force: true, maxRetries: 3 });
				} catch {}
			} catch {
				// `now` held nothing of its own (checked above): the half copy is cleared, so next start tries again
				if (o.clear)
					try {
						fs.rmSync(now, { recursive: true, force: true, maxRetries: 3 });
						fs.mkdirSync(now, { recursive: true });
					} catch {}
				use = old; // the old folder keeps working for this run
			}
		}
	} catch {
		use = '';
	}
	return use;
}

/** what an app may change in setupHome() */
export interface HomeOptions extends Omit<MoveOptions, 'at'> {
	/** the app's folder name under aGolden (default: homeName()); homeDir() follows it */
	name?: string;
}

/**
 * Makes <home>/Settings Electron's userData, moving the old settings folder (appData/<app.getName()>) there the first
 * time. Returns the folder used: the new one, the old one when its move failed, or '' on another system or when
 * nothing could be made (Electron's own place stays).
 */
export function setupHome(o: HomeOptions = {}): string {
	if (process.platform !== 'win32' && process.platform !== 'linux') return '';
	if (o.name) root = path.join(homeBase(), o.name);
	let old = '';
	try {
		old = path.join(app.getPath('appData'), app.getName());
	} catch {}
	const use = moveInto([old], path.join(homeDir(), 'Settings'), {
		bytes: !!o.bytes,
		clear: !!o.clear
	});
	if (use) {
		try {
			app.setPath('userData', use);
		} catch {}
	}
	return use;
}
