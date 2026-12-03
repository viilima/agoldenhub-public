// The kit's bottom layer: small helpers every other folder builds on, and the page trust checks (security.ts). Imports
// nothing from Electron and nothing from any app, so it is unit-tested alone.
import fs from 'node:fs/promises';
import fsSync, { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { execFile, spawn, type ExecFileOptions, type SpawnOptions } from 'node:child_process';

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

/**
 * The page's bridge (window.HUBW over 'hub', window.trayOpt over 'tray-opt'): the preload every app's window loads,
 * this package's preload.cjs (node_modules/@agoldenhub/desktop-kit in the asar when packaged).
 */
export const PRELOAD = path.join(import.meta.dirname, '..', '..', 'preload.cjs');

/** the answer of run(): `ok` is false when the program failed or ran out of time */
export interface RunResult {
	ok: boolean;
	out: string;
}

/** started with --hidden (Start with Windows / at sign-in): the window stays closed until it is asked for */
export const START_HIDDEN = process.argv.includes('--hidden');

/** Linux (the AppImage side); everything else here is Windows */
export const LNX = process.platform === 'linux';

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

/** a rename Windows refuses for a moment (an antivirus scan, the indexer holding the file): worth another try */
const BUSY = new Set(['EPERM', 'EBUSY', 'EACCES']);
const codeOf = (e: unknown): string =>
	e && typeof e === 'object' && 'code' in e && typeof e.code === 'string' ? e.code : '';

/** the folder's own entry on the disk too, so the rename survives a power cut (POSIX; Windows has no such call) */
async function syncDir(dir: string): Promise<void> {
	if (process.platform === 'win32') return;
	const h = await fs.open(dir, 'r').catch(() => null);
	await h?.sync().catch(() => {});
	await h?.close().catch(() => {});
}
function syncDirSync(dir: string): void {
	if (process.platform === 'win32') return;
	try {
		const fd = fsSync.openSync(dir, 'r');
		try {
			fsSync.fsyncSync(fd);
		} finally {
			fsSync.closeSync(fd);
		}
	} catch {}
}

export interface WriteOptions {
	/** the file's permissions when it is made (e.g. 0o600 for a secret) */
	mode?: number;
}

/**
 * Writes a file whole or not at all, and on the disk before it counts: written beside it, synced (fsync), then renamed
 * over it, so a kill or a power cut in the middle leaves the old file or the new one, never half of one or an empty
 * one. Makes its folder when it's missing. A rename Windows refuses for a moment is tried again for about 2 s, then
 * rejects (the old file stays): it never falls back to writing over the file in place.
 */
export async function writeFileAtomic(
	file: string,
	data: string | Uint8Array,
	options: WriteOptions = {}
): Promise<void> {
	await fs.mkdir(path.dirname(file), { recursive: true });
	const tmp = `${file}.tmp`;
	const h = await fs.open(tmp, 'w', options.mode);
	try {
		await h.writeFile(data);
		await h.sync();
	} finally {
		await h.close();
	}
	for (let tries = 0; ; tries++) {
		try {
			await fs.rename(tmp, file);
			break;
		} catch (e) {
			if (!BUSY.has(codeOf(e)) || tries >= 20) {
				await fs.rm(tmp, { force: true }).catch(() => {});
				throw e;
			}
			await new Promise((r) => setTimeout(r, 100));
		}
	}
	await syncDir(path.dirname(file));
}

/**
 * writeFileAtomic for the moments nothing async can finish (a window closing, Windows shutting down). Its own temporary
 * name, so it never shares one with an async write still on its way. A refused rename is tried a few times at once.
 */
export function writeFileAtomicSync(
	file: string,
	data: string | Uint8Array,
	options: WriteOptions = {}
): void {
	fsSync.mkdirSync(path.dirname(file), { recursive: true });
	const tmp = `${file}.sync.tmp`;
	const fd = fsSync.openSync(tmp, 'w', options.mode);
	try {
		fsSync.writeFileSync(fd, data);
		fsSync.fsyncSync(fd);
	} finally {
		fsSync.closeSync(fd);
	}
	for (let tries = 0; ; tries++) {
		try {
			fsSync.renameSync(tmp, file);
			break;
		} catch (e) {
			if (!BUSY.has(codeOf(e)) || tries >= 5) {
				fsSync.rmSync(tmp, { force: true });
				throw e;
			}
		}
	}
	syncDirSync(path.dirname(file));
}

/** what readJsonKept found: the value, nothing (no file yet), or a file that wasn't JSON (set aside at `setAside`) */
export type KeptJson =
	| { ok: true; value: unknown; fromBackup?: boolean }
	| { ok: false; missing: true }
	| { ok: false; missing: false; setAside: string; error: string };

/**
 * Reads a file the app keeps (its settings, its vault) without ever losing it: a file that isn't JSON (cut off, or
 * damaged) is renamed to `<file>.bad-<time>` (kept for a look, never overwritten) and its last good copy
 * (`<file>.bak`, see keepBackup) is read instead when there is one. The caller then starts from defaults knowing why.
 */
export async function readJsonKept(file: string): Promise<KeptJson> {
	let text: string;
	try {
		text = await fs.readFile(file, 'utf8');
	} catch (e) {
		if (codeOf(e) === 'ENOENT') return backupOr(file, { ok: false, missing: true });
		throw e;
	}
	try {
		return { ok: true, value: JSON.parse(text) };
	} catch (e) {
		const setAside = `${file}.bad-${Date.now()}`;
		await fs.rename(file, setAside).catch(() => {});
		return backupOr(file, {
			ok: false,
			missing: false,
			setAside,
			error: e instanceof Error ? e.message : String(e)
		});
	}
}
async function backupOr(file: string, otherwise: KeptJson): Promise<KeptJson> {
	try {
		return {
			ok: true,
			value: JSON.parse(await fs.readFile(`${file}.bak`, 'utf8')),
			fromBackup: true
		};
	} catch {
		return otherwise;
	}
}
/** readJsonKept for the few places that must finish before they return */
export function readJsonKeptSync(file: string): KeptJson {
	let text: string;
	const backup = (otherwise: KeptJson): KeptJson => {
		try {
			return {
				ok: true,
				value: JSON.parse(fsSync.readFileSync(`${file}.bak`, 'utf8')),
				fromBackup: true
			};
		} catch {
			return otherwise;
		}
	};
	try {
		text = fsSync.readFileSync(file, 'utf8');
	} catch (e) {
		if (codeOf(e) === 'ENOENT') return backup({ ok: false, missing: true });
		throw e;
	}
	try {
		return { ok: true, value: JSON.parse(text) };
	} catch (e) {
		const setAside = `${file}.bad-${Date.now()}`;
		try {
			fsSync.renameSync(file, setAside);
		} catch {}
		return backup({
			ok: false,
			missing: false,
			setAside,
			error: e instanceof Error ? e.message : String(e)
		});
	}
}

/** Keeps a copy of a file that was just read fine as `<file>.bak`: what readJsonKept falls back to. Never rejects. */
export async function keepBackup(file: string): Promise<void> {
	try {
		await writeFileAtomic(`${file}.bak`, await fs.readFile(file));
	} catch {}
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

/** a file's SHA-256 (hex), '' when it can't be read */
export const sha256File = (file: string): Promise<string> =>
	new Promise<string>((r) => {
		const h = createHash('sha256');
		createReadStream(file)
			.on('data', (d: string | Buffer) => h.update(d))
			.on('end', () => {
				r(h.digest('hex'));
			})
			.on('error', () => {
				r('');
			});
	});
