/* Where an aGolden app keeps everything: C:\Users\<you>\aGolden\<app> on Windows, ~/aGolden/<app> on Linux.
 *   <app>/Settings   Electron's userData: the app's settings, and the caches and logs Chromium keeps beside them
 *   <app>/Files      what the app saves for you (unless you picked another folder)
 *   <app>/bin        helper programs it needs
 * Nothing depends on where the .exe / AppImage itself sits: it runs from any folder and can be moved any time.
 * <app> is the app's plain name (app.getName() without " Private"), the same for every copy.
 * The first time, the settings folder the app used before (%APPDATA%\<name> on Windows, ~/.config/<name> on Linux) is
 * copied here, the copy is checked file by file, and only then is the old folder removed. If anything goes wrong the
 * old folder stays and is used for this run, and the move is tried again next time.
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

/** how setupHome() moves the old settings folder */
export interface HomeOptions {
	/**
	 * Check every copied file byte for byte (not only its size), and clear a half-made copy when the move fails, so the
	 * next start tries it again from nothing. Default: off (sizes only, a half-made copy stays).
	 */
	thorough?: boolean;
}

/**
 * Copies `old` into `now` (an empty folder), checks every file arrived with its size (`thorough`: and its bytes), notes
 * the move, and only then removes `old`. Throws when the copy doesn't match (`old` is then left as it was; `thorough`:
 * `now` is emptied again).
 */
export function moveSettings(old: string, now: string, o: HomeOptions = {}, at = new Date()): void {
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
			b.get(f) === size && (!o.thorough || sameBytes(path.join(old, f), path.join(now, f)));
		if (![...a].every(copied)) throw new Error("the copy didn't match");
	} catch (error) {
		// `now` held nothing of its own (the caller checked): the half copy goes, so the next start tries again
		if (o.thorough) {
			try {
				fs.rmSync(now, { recursive: true, force: true, maxRetries: 3 });
				fs.mkdirSync(now, { recursive: true });
			} catch {}
		}
		throw error;
	}
	fs.writeFileSync(path.join(now, NOTE), `Moved here from ${old} on ${at.toISOString()}\r\n`);
	try {
		fs.rmSync(old, { recursive: true, force: true, maxRetries: 3 });
	} catch {}
}

/**
 * Makes <home>/Settings Electron's userData, moving the old settings folder there the first time. Returns the folder
 * used: the new one, the old one when its move failed (tried again next start), or '' on another system or when
 * nothing could be made (Electron's own place stays).
 */
export function setupHome(o: HomeOptions = {}): string {
	if (process.platform !== 'win32' && process.platform !== 'linux') return '';
	const now = path.join(homeDir(), 'Settings');
	let use = now;
	try {
		fs.mkdirSync(now, { recursive: true });
		let old = '';
		try {
			old = path.join(app.getPath('appData'), app.getName());
		} catch {}
		const moveIt =
			!!old &&
			path.resolve(old).toLowerCase() !== path.resolve(now).toLowerCase() &&
			fs.existsSync(old) &&
			!empty(old) &&
			// already moved once (the old folder is left as it is)
			empty(now) &&
			!fs.existsSync(path.join(now, NOTE));
		if (moveIt) {
			try {
				moveSettings(old, now, o);
			} catch {
				use = old; // the old folder keeps working for this run; tried again next start
			}
		}
	} catch {
		use = '';
	}
	if (use) {
		try {
			app.setPath('userData', use);
		} catch {}
	}
	return use;
}
