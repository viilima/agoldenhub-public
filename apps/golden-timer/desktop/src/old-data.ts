/* What aGoldenTimer versions before 1.4 kept, brought over once (from the old app's oldhome.js). Every old file is only
 * read, never changed or deleted.
 * - Windows: until 1.3 the app ran in a small runtime that kept the timers, the log and the settings in its own browser
 *   storage (%APPDATA%\aGoldenTimer.exe\EBWebView, %LOCALAPPDATA%\…, or a ".WebView2" folder beside the .exe). The
 *   first time this version has nothing of its own yet, that storage is copied into userData, so the page finds it.
 * - Linux: the earlier version kept the same things in one small database file
 *   (~/.local/share/aGoldenTimer/localstorage/http_localhost_47813.localstorage). linuxItems() reads it, the preload
 *   fills the page's storage from it before the page starts, and linuxDone() notes that it happened.
 * - Both: the page is opened at the address its storage belongs to: http://localhost:47813/, or the one page-host.txt
 *   names (written when the Windows copy found another). */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isPageHost } from '@agoldenhub/desktop-kit/core';

/** the old versions' program names: their storage folders are named after them */
export const OLD_NAMES = ['aGoldenTimer.exe', 'aGoldenTimer'];
/** the address earlier versions opened the page at */
export const DEFAULT_HOST = 'localhost:47813';
/** written into userData once the old data was brought over: never again after that */
export const NOTE = 'moved-from-old-timer.txt';

/** the address the page is opened at: the one its saved storage belongs to */
export function pageHost(userData: string): string {
	try {
		const h = fs.readFileSync(path.join(userData, 'page-host.txt'), 'utf8').trim();
		if (isPageHost(h)) return h;
	} catch {}
	return DEFAULT_HOST;
}

/** the newest change in a folder's .ldb / .log files (ms), 0 when it has none */
function lastUsed(dir: string): number {
	try {
		const files = fs.readdirSync(dir).filter((f) => /\.(ldb|log)$/.test(f));
		return Math.max(0, ...files.map((f) => fs.statSync(path.join(dir, f)).mtimeMs));
	} catch {
		return 0;
	}
}

/** which localhost address shows up most in a storage folder's files (its keys start with _http://<host>) */
function topHost(dir: string): string {
	const seen = new Map<string, number>();
	for (const f of fs.readdirSync(dir)) {
		if (!/\.(ldb|log)$/.test(f)) continue;
		const text = fs.readFileSync(path.join(dir, f)).toString('latin1');
		for (const m of text.matchAll(/_http:\/\/((?:localhost|127\.0\.0\.1):\d{2,5})/g))
			if (m[1]) seen.set(m[1], (seen.get(m[1]) ?? 0) + 1);
	}
	return [...seen].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}

/** where a Windows version before 1.4 may have kept its storage, given %APPDATA%, %LOCALAPPDATA% and the .exe */
export function windowsPlaces(roaming: string, local: string, exe: string): string[] {
	const tail = path.join('EBWebView', 'Default', 'Local Storage', 'leveldb');
	const places: string[] = [];
	for (const n of OLD_NAMES) {
		if (roaming) places.push(path.join(roaming, n, tail));
		if (local) places.push(path.join(local, n, tail));
	}
	for (const n of OLD_NAMES) places.push(path.join(path.dirname(exe), `${n}.WebView2`, tail));
	return places;
}

/**
 * Windows: copies the old storage used last into userData, once, when this version has none of its own. Returns the
 * folder it came from, '' when nothing was copied. The files go to a staging folder first and only take their place
 * once every one copied, so a copy that stops half way (a locked file) leaves nothing and is tried again next start.
 */
export function bringOverWindows(
	userData: string,
	places: readonly string[],
	at = new Date()
): string {
	try {
		const dest = path.join(userData, 'Local Storage', 'leveldb');
		if (fs.existsSync(path.join(userData, NOTE))) return '';
		if (fs.existsSync(dest) && fs.readdirSync(dest).length) return '';
		let best = '',
			when = 0;
		for (const p of places) {
			const t = lastUsed(p);
			if (t > when) {
				when = t;
				best = p;
			}
		}
		if (!best) return '';
		const staging = `${dest}.copying`;
		fs.rmSync(staging, { recursive: true, force: true });
		fs.mkdirSync(staging, { recursive: true });
		try {
			for (const f of fs.readdirSync(best))
				if (f !== 'LOCK') fs.copyFileSync(path.join(best, f), path.join(staging, f));
			fs.rmSync(dest, { recursive: true, force: true });
			fs.renameSync(staging, dest);
		} catch (error) {
			fs.rmSync(staging, { recursive: true, force: true });
			throw error;
		}
		fs.writeFileSync(
			path.join(userData, NOTE),
			`Timers, log and settings copied from ${best} on ${at.toISOString()}\r\n`
		);
		// the old page's address: its storage belongs to it, so this version opens the same one
		try {
			const host = topHost(dest);
			if (host) fs.writeFileSync(path.join(userData, 'page-host.txt'), host);
		} catch {}
		return best;
	} catch {
		return '';
	}
}

/** what the Linux version before 1.4 kept: where it came from and every key with its text */
export interface OldItems {
	from: string;
	items: Record<string, string>;
}

/**
 * Linux: the old storage file used last, read from a copy (the old file is never opened for writing). Null when there
 * is nothing to bring over, or it was already done.
 * @param dataHome $XDG_DATA_HOME or ~/.local/share
 */
export function linuxItems(userData: string, dataHome: string): OldItems | null {
	try {
		if (fs.existsSync(path.join(userData, NOTE))) return null;
		let best = '',
			when = 0;
		for (const n of OLD_NAMES) {
			const dir = path.join(dataHome, n, 'localstorage');
			let files: string[];
			try {
				files = fs.readdirSync(dir);
			} catch {
				continue;
			}
			for (const f of files) {
				if (!/^http_(localhost|127\.0\.0\.1)_\d+\.localstorage$/.test(f)) continue;
				const t = fs.statSync(path.join(dir, f)).mtimeMs;
				if (t > when) {
					when = t;
					best = path.join(dir, f);
				}
			}
		}
		if (!best) return null;
		const tmp = path.join(userData, 'old-timer.localstorage');
		fs.mkdirSync(userData, { recursive: true });
		fs.copyFileSync(best, tmp);
		for (const x of ['-wal', '-shm']) {
			try {
				fs.copyFileSync(best + x, tmp + x);
			} catch {}
		}
		// a Map, so a key like __proto__ is kept as a key like any other
		const items = new Map<string, string>();
		try {
			const db = new DatabaseSync(tmp);
			try {
				for (const row of db.prepare('SELECT key, value FROM ItemTable').all()) {
					const v = row['value'];
					items.set(
						String(row['key']),
						typeof v === 'string'
							? v
							: v instanceof Uint8Array
								? Buffer.from(v).toString('utf16le')
								: String(v)
					);
				}
			} finally {
				db.close();
			}
		} finally {
			// the copy of the old storage never stays behind, also when it isn't a database
			for (const x of ['', '-wal', '-shm']) fs.rmSync(tmp + x, { force: true });
		}
		return items.size ? { from: best, items: Object.fromEntries(items) } : null;
	} catch {
		return null;
	}
}

/** Linux: the preload filled the page's storage from `from`; never again */
export function linuxDone(userData: string, from: string, at = new Date()): void {
	try {
		fs.writeFileSync(
			path.join(userData, NOTE),
			`Timers, log and settings copied from ${from} on ${at.toISOString()}\n`
		);
	} catch {}
}
