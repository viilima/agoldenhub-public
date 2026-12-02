/* The Danger zone at the bottom of Settings (above Updates): "Reset the app", "Uninstall" and "Uninstall
 * and delete its settings", so an app can be removed without anything else installed.
 * Wired by tray.ts (the same window.trayOpt channel).
 * Each one is pressed 3 times on the page, then THIS file asks once more in a Windows/Linux pop-up, so nothing on the page
 * can do it by itself. What it can, the app removes itself; what only works once it has closed (its own .exe, its
 * settings folder in use) is done by one plain, visible command window after it quits. Uninstall deletes only the app's
 * own .exe (wherever it is) and its own install folder (%LOCALAPPDATA%\Programs\aGolden…), never any other folder.
 * An unzipped copy (a folder with the .exe and its files side by side): only the files on its own list
 * (resources\app-files.json, written at build time by ag-afterpack.cjs) that still have the same name, size and SHA-256 are deleted,
 * then its folders and the folder itself only if nothing else is left in them. Never a pattern. Files you saved with the app (Documents\<app> or the folder you picked) are never deleted here. */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Stats } from 'node:fs';
import { app, BrowserWindow, dialog, shell } from 'electron';

import { asString, isRecord } from '@agoldenhub/types';
import { startsFile } from './desktop-entry.js';
import { cmdSafe, fill as t, isDir, isFile, LNX, readJson, spawnDetached, sys32 } from './files.js';
import * as self from './self.js'; // this app's own file, checked (never one inherited from the app that opened it)
import type { Extension } from './tray.js'; // type only: tray.ts imports this file
const exe = async (): Promise<string> =>
	LNX ? self.appimage() : (await self.portable()) || (app.isPackaged ? process.execPath : '');
const dataDirs = async (): Promise<string[]> => {
	const d = app.getPath('userData');
	return (await isDir(d)) ? [d] : [];
};
const sh = (s: string): string => `'${s.replace(/'/g, "'\\''")}'`; // a shell string

/** the question and its button for each danger-zone action */
interface DangerText {
	q: string;
	d: string;
	y: string;
}
async function texts(
	name: string,
	own: string
): Promise<Record<'reset' | 'uninstall' | 'uninstallAll', DangerText>> {
	const W = !LNX,
		data = (await dataDirs()).join('\n'),
		z = await unzipped(own),
		file = own + zText(z);
	const gone = W
		? t("It's also taken out of the Start menu and out of starting with Windows.")
		: t("It's also taken out of the app menu and out of starting when you sign in.");
	return {
		reset: {
			q: t('Reset {1}?', name),
			d: `${t(
				'Every setting goes back to how it was on the first start, and what it keeps in its settings folder (sign-ins, lists, history) is deleted:'
			)}\n${data}\n\n${t(
				'Files you saved with it (in its Files folder, or the folder you picked) stay.'
			)} ${t('{1} closes and opens again.', name)}`,
			y: t('Yes, reset it')
		},
		uninstall: {
			q: t('Uninstall {1}?', name),
			d: `${
				W
					? t('{1} closes and is deleted from this PC:', name)
					: t('{1} closes and is deleted from this computer:', name)
			}\n${file}\n\n${gone} ${t('Its settings stay in case you install it again.')} ${t(
				'Files you saved with it (in its Files folder, or the folder you picked) stay.'
			)}`,
			y: t('Yes, uninstall it')
		},
		uninstallAll: {
			q: t('Uninstall {1} and delete its settings?', name),
			d: `${
				W
					? t('{1} closes and is deleted from this PC:', name)
					: t('{1} closes and is deleted from this computer:', name)
			}\n${file}\n\n${t('Its settings folder is deleted too:')}\n${data}\n\n${gone} ${t(
				'Files you saved with it (in its Files folder, or the folder you picked) stay.'
			)}`,
			y: t('Yes, uninstall and delete')
		}
	};
}

const ownFolder = (file: string): string => {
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
const softFolder = (file: string): string => {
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
type Unzipped = NoList | Listed;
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
function zText(z: Unzipped | null): string {
	if (!z) return '';
	if (z.noList)
		return `\n\n${t(
			'This copy has no list of the files it came with, so only its .exe is deleted; the rest of its folder stays:'
		)}\n${z.dir}`;
	let s = `\n\n${t('{1} files the app came with, in:', `${z.files.length + 2}`)}\n${z.dir}\n${t(
		'Only files exactly as they were when it was built (same name, size and SHA-256) are deleted. Folders are removed only if nothing else is left in them.'
	)}`;
	if (z.kept.length)
		s += `\n\n${t('These stay (changed since it was built):')}\n${z.kept
			.slice(0, 8)
			.join('\n')}${z.kept.length > 8 ? `\n… +${z.kept.length - 8}` : ''}`;
	return s;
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
async function cleanupNow(file: string): Promise<void> {
	if (LNX) {
		const home = os.homedir();
		await sweep(
			[path.join(home, '.local/share/applications'), path.join(home, '.config/autostart')],
			(n) => n.endsWith('.desktop'),
			async (f) => startsFile(await fs.readFile(f, 'utf8'), file)
		);
		await fs.unlink(file).catch(() => {});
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
const cmdPathsOk = (paths: string[]): boolean => LNX || paths.every((p) => !p || cmdSafe(p));
// What only works once it has closed (its own .exe, its settings folder while in use): ONE plain, visible command
// window ("Removing aGoldenX…") that waits a moment, deletes those, and closes. No script file, nothing hidden.
function afterQuit(
	title: string,
	delFile: string,
	dirs: string[],
	restart: string,
	done: string,
	z?: Unzipped | null,
	soft?: string
): void {
	if (LNX) {
		const s = `while kill -0 ${process.pid} 2>/dev/null; do sleep 0.4; done; sleep 0.5; ${dirs
			.map((d) => `rm -rf ${sh(d)}`)
			.join('; ')}${restart ? `; nohup ${sh(restart)} >/dev/null 2>&1 &` : ''}`;
		if (dirs.length || restart) spawnDetached('/bin/sh', ['-c', s]);
		// a desktop without notify-send just shows nothing (its 'error' is caught inside)
		if (done) spawnDetached('notify-send', [done]);
		return;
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
	spawnDetached(process.env.ComSpec || sys32('cmd.exe'), ['/c', parts.join(' & ')], {
		windowsHide: false,
		windowsVerbatimArguments: true
	});
}

/** what the page gets back from the danger zone */
type DangerAnswer =
	| {
			ok: true;
			can?: { reset: boolean; uninstall: boolean; uninstallAll: boolean };
			exe?: string;
			data?: string[];
	  }
	| { ok: false; cancelled?: true; note?: string };
const isTextKey = (v: unknown): v is 'reset' | 'uninstall' | 'uninstallAll' =>
	v === 'reset' || v === 'uninstall' || v === 'uninstallAll';
async function handle(v: unknown): Promise<DangerAnswer> {
	let name = app.getName();
	try {
		name = trayApi.appName() || name;
	} catch {}
	const file = await exe();
	if (v === 'info')
		return {
			ok: true,
			can: { reset: true, uninstall: !!file, uninstallAll: !!file },
			exe: file,
			data: await dataDirs()
		};
	if (!isTextKey(v)) return { ok: false };
	const T = (await texts(name, file))[v];
	if ((v === 'uninstall' || v === 'uninstallAll') && !file)
		return {
			ok: false,
			note: t("This copy wasn't started from an installed file, so there's nothing to uninstall.")
		};
	// checked before asking: what can't be written into the command window is refused, never half done
	if (
		!cmdPathsOk([file, process.execPath, ownFolder(file), softFolder(file), ...(await dataDirs())])
	)
		return {
			ok: false,
			note: t(
				"This can't be done from a folder whose name has a % in it. Move {1} or remove it by hand.",
				name
			)
		};
	const w = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
	const ask: Electron.MessageBoxOptions = {
		type: 'warning',
		title: T.q,
		message: T.q,
		detail: T.d,
		buttons: [T.y, t('No')],
		defaultId: 1,
		cancelId: 1,
		noLink: true
	};
	const r = await (w ? dialog.showMessageBox(w, ask) : dialog.showMessageBox(ask));
	if (r.response !== 0) return { ok: false, cancelled: true };
	if (v === 'reset') {
		afterQuit(t('Resetting {1}...', name), '', await dataDirs(), file || process.execPath, '');
	} else {
		const own = ownFolder(file),
			z = await unzipped(file);
		if (z && !z.noList) {
			// what isn't in use goes now; the rest after it closes
			const left = await Promise.all(
				z.files.map((f) =>
					fs.unlink(f).then(
						() => false,
						() => true
					)
				)
			);
			z.files = z.files.filter((_f, i) => left[i]);
		}
		await cleanupNow(file);
		afterQuit(
			t('Removing {1}...', name),
			LNX ? '' : file,
			(own ? [own] : []).concat(v === 'uninstallAll' ? await dataDirs() : []),
			'',
			v === 'uninstallAll'
				? t('{1} is uninstalled, with its settings.', name)
				: t('{1} is uninstalled. Its settings are kept in case you install it again.', name),
			z,
			own ? '' : softFolder(file)
		);
	}
	setTimeout(() => {
		app.exit(0);
	}, 150); // straight out: no "close to the tray", no "ask before quitting"
	return { ok: true };
}

let wired = false;
let trayApi: { appName: () => string } = { appName: () => '' }; // what tray.ts hands over in wire() (tray.ts imports this file, so it can't be imported here)
export const wire = (tray: {
	appName: () => string;
	extend: (key: string, fn: Extension) => void;
}): void => {
	if (wired) return;
	wired = true;
	trayApi = tray;
	tray.extend('danger', (v) => handle(v));
};
