/* Where an aGolden app keeps its settings: ~/aGolden/<app>/Settings (C:\Users\<you>\aGolden\<app>\Settings on Windows),
 * wherever the .exe or AppImage itself sits, so it can be moved any time. <app> is the app's product name.
 * The first time, the folder the app used before (Electron's own: %APPDATA%\<app>, ~/.config/<app>) is copied there,
 * the copy is checked file by file (same bytes), and only then is the old folder removed. If anything goes wrong the
 * half-made copy is cleared, the old folder stays and is used for this run, and the move is tried again next start.
 *   useHome()   at the very top of the app's start(), before the single-instance claim (it reads userData) */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app } from 'electron';

// rebuilt by Chromium by itself, and the lock files of the copy that was running: not copied
const SKIP = new Set([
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
/** written into the new folder after a good move: it is never moved again */
export const MOVED_NOTE = 'moved-from.txt';

/** every file under a folder (relative path → size), the skipped ones left out */
function list(dir: string): Map<string, number> {
	const out = new Map<string, number>();
	const walk = (p: string, rel: string): void => {
		let entries: fs.Dirent[];
		try {
			entries = fs.readdirSync(p, { withFileTypes: true });
		} catch {
			return;
		}
		for (const e of entries) {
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
	walk(dir, '');
	return out;
}

/** nothing in it but the note and what is never copied (also: it can't be read) */
function empty(dir: string): boolean {
	try {
		return !fs.readdirSync(dir).some((n) => n !== MOVED_NOTE && !SKIP.has(n));
	} catch {
		return true;
	}
}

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

/**
 * Moves what is in an older folder into `now` once, and says which folder to use this run: `now`, or the older one
 * when its copy failed (tried again next time), or '' when `now` can't even be made.
 * @param olds the folders the app used before, first one first
 */
export function moveInto(olds: readonly string[], now: string, at = new Date()): string {
	let use = now;
	try {
		fs.mkdirSync(now, { recursive: true });
		for (const old of olds) {
			if (same(old, now) || !fs.existsSync(old) || empty(old)) continue;
			// already moved once, or the new folder is in use already: the old folder is left as it is
			if (!empty(now) || fs.existsSync(path.join(now, MOVED_NOTE))) continue;
			try {
				fs.cpSync(old, now, {
					recursive: true,
					force: true,
					preserveTimestamps: true,
					filter: (src) => !SKIP.has(path.basename(src))
				});
				const a = list(old),
					b = list(now);
				const copied = ([f, size]: [string, number]): boolean =>
					b.get(f) === size && sameBytes(path.join(old, f), path.join(now, f));
				if (![...a].every(copied)) throw new Error("the copy didn't match");
				fs.writeFileSync(
					path.join(now, MOVED_NOTE),
					`Moved here from ${old} on ${at.toISOString()}\r\n`
				);
				// only after a good copy
				try {
					fs.rmSync(old, { recursive: true, force: true, maxRetries: 3 });
				} catch {}
			} catch {
				// `now` held nothing of its own (checked above): clear the half copy, so next start tries again
				try {
					fs.rmSync(now, { recursive: true, force: true, maxRetries: 3 });
					fs.mkdirSync(now, { recursive: true });
				} catch {}
				use = old;
			}
		}
	} catch {
		use = '';
	}
	return use;
}

/** ~/aGolden; on Windows Documents\aGolden when C:\Users\<you>\aGolden can't be made or written */
function base(): string {
	const home = path.join(os.homedir(), 'aGolden');
	if (process.platform !== 'win32') return home;
	try {
		fs.mkdirSync(home, { recursive: true });
		fs.accessSync(home, fs.constants.W_OK);
		return home;
	} catch {}
	try {
		return path.join(app.getPath('documents'), 'aGolden');
	} catch {
		return home;
	}
}

/** ~/aGolden/<name> (C:\Users\<you>\aGolden\<name>): the app's own folder */
export const homeDir = (name = app.getName()): string => path.join(base(), name);

/**
 * Makes ~/aGolden/<name>/Settings the app's userData (moving Electron's default folder there once) and returns the
 * folder in use, '' when none could be set (Electron's own then stays). Windows and Linux only.
 */
export function useHome(name = app.getName()): string {
	if (process.platform !== 'win32' && process.platform !== 'linux') return '';
	let olds: string[] = [];
	try {
		olds = [path.join(app.getPath('appData'), app.getName())];
	} catch {}
	const use = moveInto(olds, path.join(homeDir(name), 'Settings'));
	if (use) {
		try {
			app.setPath('userData', use);
		} catch {
			return '';
		}
	}
	return use;
}
