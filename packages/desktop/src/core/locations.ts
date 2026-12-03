// Where each app is installed on this computer, and where new ones go.
import { errorCode, isFile, LNX, run, state, sys32 } from '../base/index.js';
import type { App, HereApp } from '../base/index.js';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs/promises';
import { app } from 'electron';
import { file as ownFile, linux } from '../platform/index.js';
import { ulog } from './log.js';
import { D } from './settings.js';
import { installable } from './catalog.js';
const assetOf = (a: App): string => (!a.win ? '' : !LNX && a.win.zip ? a.win.zip : a.win.exe);
/** the file name of the app's program as it is installed here (its catalog name when it isn't found) */
const exeOf = async (a: HereApp): Promise<string> => {
	const p = await findExe(a);
	return p ? path.basename(p) : a.win.exe;
};
const LEGACY = (): string =>
	path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Programs');
const C_ROOT = (): string => path.join(`${process.env.SystemDrive || 'C:'}\\`, 'aGolden');
// the place before (kept for apps already there)
const DEFAULT_ROOT = (): string => path.join(os.homedir(), 'aGolden');
// a new, empty folder you pick right in a drive (D:\aGolden) would let every account on the PC change the apps in it:
// only this account, SYSTEM and the administrators keep access (Windows' own icacls; nothing inherited from the drive)
async function lockDown(d: string): Promise<void> {
	const user = process.env['USERNAME'];
	if (!user) {
		ulog(`couldn't lock ${d}: USERNAME isn't set`);
		return;
	}
	const domain = process.env['USERDOMAIN'];
	const who = domain ? `${domain}\\${user}` : user;
	const { ok } = await run(sys32('icacls.exe'), [
		d,
		'/inheritance:r',
		'/grant:r',
		`${who}:(OI)(CI)F`,
		'*S-1-5-18:(OI)(CI)F',
		'*S-1-5-32-544:(OI)(CI)F'
	]);
	if (!ok) ulog(`couldn't lock ${d}: icacls failed`);
}
/** where new apps go: the folder picked in Settings, else C:\Users\<you>\aGolden (made now when `make`), else the old place */
async function installRoot(make?: boolean): Promise<string> {
	if (D.installDir) return D.installDir;
	const c = DEFAULT_ROOT();
	if (state.rootOk === null || (make && !state.rootOk)) {
		try {
			if ((await fs.stat(c)).isDirectory()) {
				await fs.access(c, fs.constants.W_OK);
				state.rootOk = true;
			}
		} catch (e) {
			state.rootOk = errorCode(e) === 'ENOENT' ? null : false;
		}
		if (state.rootOk === null && make) {
			try {
				await fs.mkdir(c);
				await fs.access(c, fs.constants.W_OK);
				state.rootOk = true;
			} catch {
				state.rootOk = false;
			}
		}
	}
	return state.rootOk === false ? LEGACY() : c;
}
const legacyPath = (a: HereApp): string =>
	LNX || a.win.service ? '' : path.join(LEGACY(), a.win.folder, a.win.exe);
const cRootPath = (a: HereApp): string =>
	LNX || a.win.service ? '' : path.join(C_ROOT(), a.win.folder, a.win.exe);
// installed in C:\aGolden before
const defaultPath = async (a: HereApp): Promise<string> =>
	LNX
		? path.join(linux.APPS_DIR, a.win.exe)
		: a.win.service
			? path.join(process.env.ProgramFiles || 'C:\\Program Files', a.win.folder, a.win.exe)
			: path.join(await installRoot(), a.win.folder, a.win.exe);
interface Scan {
	at: number;
	map: Record<string, string> | null;
	busy: Promise<Record<string, string>> | null;
}
let scan: Scan = { at: 0, map: null, busy: null };
/**
 * The next look at Desktop / Downloads / Documents searches them again ("Check for updates"). `forget`: the last
 * search's answer is dropped too (until then findExe() still uses it).
 */
function invalidateScan(forget = false): void {
	scan.at = 0;
	if (forget) scan.map = null;
}
/**
 * Whether a file found by name in Desktop / Downloads / Documents is really a program of its kind (a Windows .exe starts
 * with "MZ", an AppImage is an ELF file with "AI" and its type at byte 8): a renamed zip, a half download or a text file
 * of that name is never taken for the app (and so never run or written over by an update).
 */
async function looksLikeApp(file: string): Promise<boolean> {
	let fh: fs.FileHandle | null = null;
	try {
		fh = await fs.open(file, 'r');
		const b = Buffer.alloc(11);
		const { bytesRead } = await fh.read(b, 0, 11, 0);
		if (/\.exe$/i.test(file)) return bytesRead >= 2 && b.toString('latin1', 0, 2) === 'MZ';
		if (/\.appimage$/i.test(file))
			return (
				bytesRead === 11 &&
				b.toString('latin1', 0, 4) === '\x7fELF' &&
				b.toString('latin1', 8, 10) === 'AI' &&
				(b[10] === 1 || b[10] === 2)
			);
		return false;
	} catch {
		return false;
	} finally {
		await fh?.close().catch(() => {});
	}
}
async function scanFolders(): Promise<Record<string, string>> {
	if (scan.map && Date.now() - scan.at < 5 * 60000) return scan.map;
	if (scan.busy) return scan.busy;
	const busy = (async () => {
		const want = new Set(installable().map((a) => a.win.exe.toLowerCase())),
			map: Record<string, string> = {};
		const look = async (dir: string, deeper: boolean): Promise<void> => {
			let list;
			try {
				list = await fs.readdir(dir, { withFileTypes: true });
			} catch {
				return;
			}
			const subs: string[] = [],
				hits: { n: string; p: string }[] = [];
			for (const d of list) {
				const n = d.name.toLowerCase();
				if (d.isFile() && want.has(n)) hits.push({ n, p: path.join(dir, d.name) });
				else if (deeper && d.isDirectory()) subs.push(path.join(dir, d.name));
			}
			for (const h of hits) if (!map[h.n] && (await looksLikeApp(h.p))) map[h.n] = h.p;
			await Promise.all(subs.map((x) => look(x, false)));
		};
		const where = (name: 'desktop' | 'downloads' | 'documents'): string => {
			try {
				return app.getPath(name);
			} catch {
				return ''; // some Linux desktops have no such folder: nothing to search there
			}
		};
		await Promise.all(
			[where('desktop'), where('downloads'), where('documents')]
				.filter(Boolean)
				.map((b) => look(b, true))
		);
		scan = { at: Date.now(), map, busy: null };
		return map;
	})();
	scan.busy = busy;
	// a search that failed is never kept as the answer: the next look tries again
	return busy.finally(() => {
		if (scan.busy === busy) scan.busy = null;
	});
}
/** the last search's answer for this file name (no new search) */
const scanned = (exeLower: string): string => scan.map?.[exeLower] ?? '';
/** size:modified time of a file, '' when it can't be read: tells whether it changed since */
const fileSig = async (p: string): Promise<string> => {
	try {
		const st = await fs.stat(p);
		return `${st.size}:${Math.round(st.mtimeMs)}`;
	} catch {
		return '';
	}
};
/** the first of these that is a file, '' for none; looked at in order, so an earlier place wins */
async function firstFile(paths: (string | null | undefined)[]): Promise<string> {
	for (const p of paths) if (p && (await isFile(p))) return p;
	return '';
}
const knownPlaces = async (a: HereApp): Promise<string[]> => [
	D.paths[a.key] ?? '',
	await defaultPath(a),
	cRootPath(a),
	legacyPath(a)
];
/** where the app is: where it was put or found before, else Desktop / Downloads / Documents (searched every 5 minutes at most) */
async function findExeAnywhere(a: HereApp): Promise<string> {
	if (a.key === 'hub' && selfExe) return selfExe;
	const p = await firstFile(await knownPlaces(a));
	if (p) return p;
	const m = await scanFolders();
	return firstFile([m[a.win.exe.toLowerCase()]]);
}
/** where the app is, without searching folders again (the last search's answer counts) */
async function findExe(a: HereApp): Promise<string> {
	if (a.key === 'hub' && selfExe) return selfExe;
	return firstFile([...(await knownPlaces(a)), scanned(a.win.exe.toLowerCase())]);
}

/** this app's own file (the portable .exe or the AppImage), '' when it isn't one (run from source); see findSelf() */
export let selfExe = '';
/** Looks for this app's own file once, before the window opens (start() waits for it). */
export async function findSelf(): Promise<void> {
	selfExe = await ownFile();
}

export {
	C_ROOT,
	DEFAULT_ROOT,
	assetOf,
	defaultPath,
	exeOf,
	fileSig,
	findExe,
	findExeAnywhere,
	installRoot,
	invalidateScan,
	lockDown,
	looksLikeApp
};
