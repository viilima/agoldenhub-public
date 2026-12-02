// The way in to this folder from outside it. Small shared pieces every other folder builds on: the state, the paths,
// helpers. Imports nothing from this app.
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { execFile, spawn, type ExecFileOptions, type SpawnOptions } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import type { RunResult, SharedState } from './types.js';

export type * from './types.js';
export {
	asBoolean,
	asString,
	asStrings,
	errorCode,
	errorMessage,
	errorName,
	isRecord,
	prop,
	sleep
} from '@agoldenhub/types';
export {
	argBool,
	argStr,
	createRouter,
	isInternalNavigation,
	isTrustedSender,
	isWebUrl
} from './security.js';
export type { CallArgs, CallTable } from './security.js';

// Where the files the app loads from itself live, relative to this package's root folder (packages/desktop, or
// node_modules/@agoldenhub/desktop in the asar when packaged). page/ is the SvelteKit page from apps/app-store/svelte-app, copied in by
// scripts/copy-page.mjs (npm run build). What belongs to one desktop app (update-config.json, the Windows helper) is
// found from app.getAppPath() instead: apps/app-store/windows or apps/app-store/linux-appimage.

const ROOT = path.resolve(import.meta.dirname, '..', '..');

/** the page, what Vite copies next to it from apps/app-store/svelte-app/static/ (shared with the Android app), and the app icons */
export const UI_BUILD = path.join(ROOT, 'page');
export const UI_INDEX = path.join(UI_BUILD, 'index.html');
/** the same page as a URL: the only sender the page's IPC channels trust */
export const UI_URL = pathToFileURL(UI_INDEX).href;
export const ICON = path.join(UI_BUILD, 'icon.png');
/** the app icons the page shows (apps/app-store/svelte-app/src/lib/assets/apps/<key>.png), also used for the tray menu and Linux app menu */
export const APP_ICONS = path.join(UI_BUILD, 'apps');
export const PRELOAD = path.join(ROOT, 'preload.cjs');

// What several modules share and change while the app runs. An ES module can't assign to a name it imported, so
// anything that more than one file writes lives on this object. Everything else stays private to its own file.
export const state: SharedState = {
	/** the main BrowserWindow, null before it opens */
	win: null,
	/** the tray icon, null while it isn't made (or can't be) */
	tray: null,
	/** true once the app is on its way out: the X and the tray then stop asking */
	quitting: false,
	/** GitHub token from update-config.json (CI writes it), '' without one */
	token: '',
	/** whether the default install folder can be written: null = not looked at yet */
	rootOk: null,
	/** the last list of apps `status()` made, for the tray menu */
	lastApps: [],
	/** the timer that watches which program is in front (use tracking), null while off */
	fgProc: null,
	/** exe name (without .exe) -> app key, null: made again on the next use */
	exeMap: null
};

// Small things more than one file needed.

/** started with --hidden (Windows startup): the window stays closed until the tray icon is used */
export const START_HIDDEN = process.argv.includes('--hidden');

/** Linux (the AppImage side); everything else here is Windows */
export const LNX = process.platform === 'linux';
export const OSN = LNX ? 'Linux' : 'Windows';
/** how messages call the machine the app runs on */
export const THIS_MACHINE = LNX ? 'computer' : 'PC';

/** "{1}" is filled with the first value, "{2}" with the second… */
export const fill = (text: string, ...values: string[]): string =>
	text.replace(/\{(\d)\}/g, (_m, n: string) => values[Number(n) - 1] ?? '');

/** a JSON file's content, as `unknown`: narrow it before use (it rejects when the file is missing or isn't JSON) */
export const readJson = async (file: string): Promise<unknown> =>
	JSON.parse(await fs.readFile(file, 'utf8'));

/** the same, for the few places that must finish before they return (see where it is used) */
export const readJsonSync = (file: string): unknown =>
	JSON.parse(fsSync.readFileSync(file, 'utf8'));

/** is there a file (not a folder) at this path? false for '', null and anything that can't be read */
export const isFile = async (p: string | null | undefined): Promise<boolean> => {
	try {
		return !!p && (await fs.stat(p)).isFile();
	} catch {
		return false;
	}
};

/** is there a folder at this path? */
export const isDir = async (p: string | null | undefined): Promise<boolean> => {
	try {
		return !!p && (await fs.stat(p)).isDirectory();
	} catch {
		return false;
	}
};

/** is there anything (a file or a folder) at this path? */
export const exists = async (p: string): Promise<boolean> => {
	try {
		await fs.access(p);
		return true;
	} catch {
		return false;
	}
};

/**
 * Writes a file whole or not at all: beside it first, then renamed over it, so a kill in the middle can't leave half a
 * file. Makes its folder when it's missing.
 */
export async function writeFileAtomic(file: string, data: string): Promise<void> {
	await fs.mkdir(path.dirname(file), { recursive: true });
	const tmp = `${file}.tmp`;
	await fs.writeFile(tmp, data);
	try {
		await fs.rename(tmp, file);
	} catch {
		// Windows can refuse the rename while something (an antivirus scan) holds the file: write it directly then
		await fs.writeFile(file, data);
		await fs.rm(tmp, { force: true });
	}
}

/**
 * writeFileAtomic for the moments nothing async can finish (a window closing, Windows shutting down). Its own temporary
 * name, so it never shares one with an async write still on its way.
 */
export function writeFileAtomicSync(file: string, data: string): void {
	fsSync.mkdirSync(path.dirname(file), { recursive: true });
	const tmp = `${file}.sync.tmp`;
	fsSync.writeFileSync(tmp, data);
	try {
		fsSync.renameSync(tmp, file);
	} catch {
		fsSync.writeFileSync(file, data);
		fsSync.rmSync(tmp, { force: true });
	}
}

/**
 * fn over every item, at most `limit` at a time, the answers in the items' order. For many small file reads at once
 * (each open file holds a handle until it is read, and a process may only hold so many).
 */
export async function mapLimit<T, R>(
	items: readonly T[],
	limit: number,
	fn: (item: T) => Promise<R>
): Promise<R[]> {
	const out = new Array<R>(items.length);
	let next = 0;
	const worker = async (): Promise<void> => {
		while (next < items.length) {
			const i = next++;
			out[i] = await fn(items[i] as T);
		}
	};
	await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
	return out;
}

/** what serial() gives: call it to queue the job; idle() resolves once nothing is queued or running */
export type Serial = (() => Promise<void>) & { idle: () => Promise<void> };

/**
 * Runs `job` one at a time, for writes to one file that must never overlap (two saves of hub.json at once could leave
 * the older one last). A call while a job runs queues one more; calls while that one still waits share it, since it
 * reads the newest state when it starts. The promise never rejects: the job's own failure is dropped.
 */
export function serial(job: () => Promise<void>): Serial {
	let tail: Promise<void> = Promise.resolve();
	let waiting: Promise<void> | null = null;
	const run = (): Promise<void> => {
		if (waiting) return waiting;
		const next = tail
			.then(() => {
				waiting = null;
				return job();
			})
			.catch(() => {});
		waiting = next;
		tail = next;
		return next;
	};
	return Object.assign(run, { idle: () => tail });
}

/**
 * A program in Windows' own System32 folder, by its full path. A bare name ("reg.exe") is looked for in the current
 * folder before PATH, so a file of that name planted there would run instead.
 */
export const sys32 = (exe: string): string =>
	path.join(process.env['SystemRoot'] || process.env['WINDIR'] || 'C:\\Windows', 'System32', exe);

/**
 * Starts a program that lives on by itself (it isn't waited for). A program that can't start (missing, not allowed)
 * reports that as an 'error' event, not a throw: without a listener that event would end this app, so it is caught
 * here and only logged through `onError`. Returns false when it couldn't even be asked to start.
 */
export function spawnDetached(
	file: string,
	args: readonly string[],
	options: SpawnOptions = {},
	onError: (e: Error) => void = () => {}
): boolean {
	try {
		const p = spawn(file, args, { detached: true, stdio: 'ignore', ...options });
		p.on('error', onError);
		p.unref();
		return true;
	} catch (e) {
		onError(e instanceof Error ? e : new Error(String(e)));
		return false;
	}
}

/**
 * Can this path be written into a cmd.exe line between double quotes? `%` would be read as a variable and `"` would end
 * the quotes; neither can be escaped there, so such a path is refused instead.
 */
export const cmdSafe = (p: string): boolean => !/["%\r\n]/.test(p);

/** Runs a program without a window. Never rejects: `ok` is false when it failed or ran out of time (15 s unless told). */
export function run(
	file: string,
	args: string[],
	options: ExecFileOptions = {}
): Promise<RunResult> {
	return new Promise((resolve) =>
		execFile(file, args, { windowsHide: true, timeout: 15000, ...options }, (err, stdout) => {
			resolve({ ok: !err, out: String(stdout) });
		})
	);
}
