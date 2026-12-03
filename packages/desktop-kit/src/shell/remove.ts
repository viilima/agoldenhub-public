/* What the Danger zone (danger.ts) removes, and how: the app's own install folder, an unzipped copy's own files, its
 * shortcuts and sign-in entries, and the one visible command window that deletes what is in use once the app has quit.
 * An unzipped copy (a folder with the .exe and its files side by side): only the files on its own list
 * (resources\app-files.json, written at build time by the Windows app's afterPack) that still have the same name, size
 * and SHA-256 are deleted, then its folders and the folder itself only if nothing else is left in them. Never a
 * pattern. */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Stats } from 'node:fs';
import { app, shell } from 'electron';

import {
	asString,
	cmdSafe,
	isFile,
	isRecord,
	LNX,
	readJson,
	spawnDetached,
	sys32
} from '../base/index.js';
import { linux, self } from '../platform/index.js';

const sh = (s: string): string => `'${s.replace(/'/g, "'\\''")}'`; // a shell string

export const ownFolder = (file: string): string => {
	// its own install folder (%LOCALAPPDATA%\Programs\aGolden…) — never Downloads, Desktop or any other folder
	if (LNX || !file) return '';
	const dir = path.dirname(file),
		progs = path.join(process.env.LOCALAPPDATA || '', 'Programs');
	return path.dirname(dir).toLowerCase() === progs.toLowerCase() &&
		/^agolden/i.test(path.basename(dir))
		? dir
		: '';
};
// An app in the shared aGolden folder (C:\aGolden\<app>\<app>.exe, put there by aGoldenHub): its folder also holds
// what you saved with it (Files), so it's never deleted with everything in it: after the exe goes, it's removed only if
// it's empty (plain rmdir).
export const softFolder = (file: string): string => {
	if (LNX || !file) return '';
	const dir = path.dirname(file);
	return /^agolden$/i.test(path.basename(path.dirname(dir))) && /^agolden/i.test(path.basename(dir))
		? dir
		: '';
};
// An unzipped copy (Windows): the folder its .exe sits in, when it isn't a single-file (portable) or an installed copy.
// What it deletes comes ONLY from resources\app-files.json, written at build time by ag-afterpack.js: each file there is
// deleted only if it still has the same name, the same size AND the same SHA-256; anything else (a file that changed, a file not on the
// list, a list that's missing) stays and is named in the pop-up. Nothing is ever matched by a pattern.
const LIST = path.join('resources', 'app-files.json');
export const safeRel = (r: unknown): r is string =>
	typeof r === 'string' &&
	r.length > 0 &&
	!path.isAbsolute(r) &&
	!/^[a-z]:/i.test(r) &&
	!r.split(/[\\/]+/).some((x) => x === '..' || x === '.');
/** an unzipped copy (see unzipped()): without a list of its own files only its .exe goes */
interface NoList {
	dir: string;
	files: string[];
	dirs: string[];
	kept: string[];
	noList: true;
}
/** an unzipped copy whose file list was read */
interface Listed {
	dir: string;
	top: string;
	files: string[];
	dirs: string[];
	kept: string[];
	list: string;
	noList?: undefined;
}
export type Unzipped = NoList | Listed;
export async function unzipped(file: string): Promise<Unzipped | null> {
	if (LNX || !file || !app.isPackaged || ownFolder(file) || (await self.portable())) return null;
	const dir = path.dirname(file),
		me = path.basename(file).toLowerCase();
	let m: unknown = null;
	try {
		m = await readJson(path.join(dir, LIST));
	} catch {}
	if (!isRecord(m) || !Array.isArray(m.files) || asString(m.exe).toLowerCase() !== me) {
		// no list of its own (or not this .exe's): only the .exe goes, as before; the rest of the folder stays
		const asar = await isFile(path.join(dir, 'resources', 'app.asar'));
		return asar ? { dir, files: [], dirs: [], kept: [], noList: true } : null;
	}
	const files: string[] = [],
		kept: string[] = [];
	const entries: unknown[] = m.files;
	// one file at a time: each is read whole for its SHA-256, and an app's files add up to hundreds of MB
	for (const e of entries) {
		if (!Array.isArray(e)) continue;
		const row: unknown[] = e;
		const [rel, size, sha] = row;
		if (!safeRel(rel) || !Number.isFinite(size)) continue;
		if (rel.toLowerCase() === me) continue; // the .exe itself: deleted by its own path
		const f = path.join(dir, rel);
		let st: Stats;
		try {
			st = await fs.stat(f);
		} catch {
			continue;
		} // already gone
		let same = st.isFile() && st.size === size;
		if (same && typeof sha === 'string') {
			try {
				same =
					crypto
						.createHash('sha256')
						.update(await fs.readFile(f))
						.digest('hex') === sha;
			} catch {
				same = false;
			}
		}
		(same ? files : kept).push(f);
	}
	const rawDirs: unknown[] = Array.isArray(m.dirs) ? m.dirs : [];
	const dirs = rawDirs
		.filter(safeRel)
		.map((d) => path.join(dir, d))
		.sort((x, y) => y.split(/[\\/]/).length - x.split(/[\\/]/).length); // deepest first, each only if empty
	// the folder itself: only if empty, and never a person's own folder (Downloads, Desktop, Documents, home, a drive)
	const keys: ('downloads' | 'desktop' | 'documents' | 'home')[] = [
		'downloads',
		'desktop',
		'documents',
		'home'
	];
	const mine = keys.map((k) => {
		try {
			return path.resolve(app.getPath(k)).toLowerCase();
		} catch {
			return '';
		}
	});
	const res = path.resolve(dir),
		root = path.parse(res).root;
	const top =
		mine.includes(res.toLowerCase()) ||
		res.toLowerCase() === root.toLowerCase() ||
		res.toLowerCase() + path.sep === root.toLowerCase()
			? ''
			: dir;
	return { dir, top, files, dirs, kept, list: path.join(dir, LIST) };
}
// What the app can do itself while it still runs: its Start menu / desktop shortcuts and its "start with Windows" entry
// (Windows), or its app menu / autostart entries and the AppImage itself (Linux: a running file can be deleted).
/** every file in these folders whose name passes `named` and that `drop` says goes is deleted (each on its own) */
async function sweep(
	dirs: string[],
	named: (n: string) => boolean,
	drop: (f: string) => Promise<boolean>
): Promise<void> {
	await Promise.all(
		dirs.map(async (d) => {
			const list = await fs.readdir(d).catch((): string[] => []);
			await Promise.all(
				list.filter(named).map(async (n) => {
					const f = path.join(d, n);
					try {
						if (await drop(f)) await fs.unlink(f);
					} catch {}
				})
			);
		})
	);
}
/** `keepFile`: Linux leaves the AppImage itself where it is (an app that keeps it outside its own folder) */
export async function cleanupNow(file: string, keepFile = false): Promise<void> {
	if (LNX) {
		const home = os.homedir();
		await sweep(
			[path.join(home, '.local/share/applications'), path.join(home, '.config/autostart')],
			(n) => n.endsWith('.desktop'),
			async (f) => linux.startsFile(await fs.readFile(f, 'utf8'), file)
		);
		if (!keepFile) await fs.unlink(file).catch(() => {});
		return;
	}
	await sweep(
		[
			path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
			app.getPath('desktop')
		],
		(n) => /\.lnk$/i.test(n),
		// Electron reads a shortcut only synchronously; each is a small file
		(f) =>
			Promise.resolve(
				path.resolve(shell.readShortcutLink(f).target).toLowerCase() ===
					path.resolve(file).toLowerCase()
			)
	);
}
/** text for cmd's title / echo: without the characters cmd would act on */
const plain = (s: string): string => s.replace(/[&|<>^%"()\r\n]/g, '');
/**
 * Every path afterQuit() would write into the Windows command line can go there between double quotes (no % or ").
 * Linux quotes with sh() instead, which takes anything.
 */
export const cmdPathsOk = (paths: string[]): boolean => LNX || paths.every((p) => !p || cmdSafe(p));
// What only works once it has closed (its own .exe, its settings folder while in use): ONE plain, visible command
// window ("Removing aGoldenX…") that waits a moment, deletes those, and closes. No script file, nothing hidden.
// Returns false when that couldn't be started: the caller then doesn't quit (nothing would be removed).
export function afterQuit(
	title: string,
	delFile: string,
	dirs: string[],
	restart: string,
	done: string,
	z?: Unzipped | null,
	soft?: string
): boolean {
	if (LNX) {
		const s = `while kill -0 ${process.pid} 2>/dev/null; do sleep 0.4; done; sleep 0.5; ${dirs
			.map((d) => `rm -rf ${sh(d)}`)
			.join('; ')}${restart ? `; nohup ${sh(restart)} >/dev/null 2>&1 &` : ''}`;
		if ((dirs.length || restart) && !spawnDetached('/bin/sh', ['-c', s])) return false;
		// a desktop without notify-send just shows nothing (its 'error' is caught inside)
		if (done) spawnDetached('notify-send', [done]);
		return true;
	}
	const q = (x: string): string => `"${x}"`,
		wait = 'timeout /t 3 /nobreak >nul';
	// title and echo take plain text: cmd's own characters in it would be read as commands, so they are left out
	const head = plain(title),
		tail = plain(done);
	const twice = (cmd: string, x: string): string => `${cmd} & if exist ${q(x)} (${wait} & ${cmd})`;
	const parts = ['chcp 65001 >nul', `title ${head}`, `echo ${head}`, wait]; // 65001: accents show right in any language
	if (delFile) parts.push(twice(`del /f /q ${q(delFile)}`, delFile));
	if (soft && !(z && !z.noList)) parts.push(`rmdir ${q(soft)} 2>nul`); // only if empty (its Files folder stays)
	for (const d of dirs) parts.push(twice(`rmdir /s /q ${q(d)}`, d));
	if (z && !z.noList) {
		// an unzipped copy: what's left of its listed files (exact paths), its list,
		const one = (f: string): string => `del /f /q ${q(f)}`; // then its folders and the folder itself, each only if empty
		// a listed name with a % in it can't be written safely: that file stays (and so then does its folder)
		const files = z.files.filter(cmdSafe);
		for (const f of files) parts.push(files.length > 25 ? one(f) : twice(one(f), f));
		parts.push(one(z.list));
		for (const d of z.dirs.filter(cmdSafe)) parts.push(`rmdir ${q(d)} 2>nul`);
		if (z.top) parts.push(`rmdir ${q(z.top)} 2>nul`);
	}
	if (restart) parts.push(`start "" ${q(restart)}`);
	if (tail) parts.push('echo.', `echo ${tail}`, 'timeout /t 4 >nul');
	return spawnDetached(process.env.ComSpec || sys32('cmd.exe'), ['/c', parts.join(' & ')], {
		windowsHide: false,
		windowsVerbatimArguments: true
	});
}

/**
 * afterQuit() for an app that keeps everything in its own folder (danger-home.ts): these files, then these folders
 * (with everything in them), then `soft` only if nothing is left in it. Linux and Windows alike; every path a
 * Windows line would hold has been checked with cmdPathsOk() first.
 */
export function afterQuitFiles(
	title: string,
	files: string[],
	dirs: string[],
	soft: string,
	done: string
): boolean {
	if (LNX) {
		const steps = [
			...files.map((f) => `rm -f ${sh(f)}`),
			...dirs.map((d) => `rm -rf ${sh(d)}`),
			...(soft ? [`rmdir ${sh(soft)} 2>/dev/null`] : [])
		];
		if (
			steps.length &&
			!spawnDetached('/bin/sh', [
				'-c',
				`while kill -0 ${process.pid} 2>/dev/null; do sleep 0.4; done; sleep 0.5; ${steps.join('; ')}`
			])
		)
			return false;
		if (done) spawnDetached('notify-send', [done]);
		return true;
	}
	const q = (x: string): string => `"${x}"`,
		wait = 'timeout /t 3 /nobreak >nul';
	const head = plain(title),
		tail = plain(done);
	const twice = (cmd: string, x: string): string => `${cmd} & if exist ${q(x)} (${wait} & ${cmd})`;
	const parts = ['chcp 65001 >nul', `title ${head}`, `echo ${head}`, wait];
	for (const f of files) parts.push(twice(`del /f /q ${q(f)}`, f));
	for (const d of dirs) parts.push(twice(`rmdir /s /q ${q(d)}`, d));
	if (soft) parts.push(`rmdir ${q(soft)} 2>nul`);
	if (tail) parts.push('echo.', `echo ${tail}`, 'timeout /t 4 >nul');
	return spawnDetached(process.env.ComSpec || sys32('cmd.exe'), ['/c', parts.join(' & ')], {
		windowsHide: false,
		windowsVerbatimArguments: true
	});
}
