// Writing a file whole or not at all, and so it survives a power cut: the new content goes into a file beside it,
// is flushed to the disk, then renamed over the old one, and the folder is flushed so the rename itself is kept.
// Windows can refuse the rename for a moment (an antivirus scan, a reader holding the file): it is tried again a few
// times; if it is still refused, the old file is moved aside first, and removed only once the new one is in place.
// Nothing ever writes into the file itself, so a kill or a crash can't leave it half written. A crash between moving the
// old file aside and renaming the new one in leaves no file at all: recover() (called by readJson / readJsonSync, the
// way every caller reads these files back) puts the right one back first.
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { errorCode, sleep } from '@agoldenhub/types';

export interface WriteOptions {
	/** the file's permissions when it is made (e.g. 0o600 for a secret) */
	mode?: number;
}

/** how often a refused rename is tried, and the wait before the next try (it grows by this much each time) */
export const RENAME_TRIES = 6;
export const RENAME_WAIT_MS = 50;

/** what Windows answers while something else holds the file: worth trying again */
const busy = (e: unknown): boolean => ['EPERM', 'EBUSY', 'EACCES'].includes(errorCode(e));

/** waits `ms` without giving up the thread (for the writes that must finish before they return) */
const sleepSync = (ms: number): void => {
	Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
};

async function renameRetry(from: string, to: string): Promise<void> {
	for (let i = 1; ; i++) {
		try {
			await fs.rename(from, to);
			return;
		} catch (e) {
			if (!busy(e) || i >= RENAME_TRIES) throw e;
			await sleep(RENAME_WAIT_MS * i);
		}
	}
}
function renameRetrySync(from: string, to: string): void {
	for (let i = 1; ; i++) {
		try {
			fsSync.renameSync(from, to);
			return;
		} catch (e) {
			if (!busy(e) || i >= RENAME_TRIES) throw e;
			sleepSync(RENAME_WAIT_MS * i);
		}
	}
}

/** flushes a folder's entries (the rename) to the disk; Windows can't open a folder for that, and needn't */
async function syncDir(dir: string): Promise<void> {
	if (process.platform === 'win32') return;
	let h: fs.FileHandle | undefined;
	try {
		h = await fs.open(dir, 'r');
		await h.sync();
	} catch {
		// a file system that can't flush a folder: the file itself is flushed already
	} finally {
		await h?.close().catch(() => {});
	}
}
function syncDirSync(dir: string): void {
	if (process.platform === 'win32') return;
	let fd: number | undefined;
	try {
		fd = fsSync.openSync(dir, 'r');
		fsSync.fsyncSync(fd);
	} catch {
		// as above
	} finally {
		if (fd !== undefined) fsSync.closeSync(fd);
	}
}

/**
 * The new file takes the old one's place: renamed over it, or (when that stays refused) the old one moved aside to
 * `aside` first and removed once the new one is in. Rejects with the old file untouched when neither works.
 */
async function replace(tmp: string, file: string, aside: string): Promise<void> {
	try {
		await renameRetry(tmp, file);
		return;
	} catch (e) {
		// only a file is moved aside (a folder in its place is an error, not a held file)
		if (
			!busy(e) ||
			!(await fs.stat(file).then(
				(s) => s.isFile(),
				() => false
			))
		)
			throw e;
	}
	await renameRetry(file, aside);
	try {
		await renameRetry(tmp, file);
	} catch (e) {
		await fs.rename(aside, file).catch(() => {}); // the old one back where it was
		throw e;
	}
	await fs.rm(aside, { force: true }).catch(() => {});
}
const isFileSync = (p: string): boolean => {
	try {
		return fsSync.statSync(p).isFile();
	} catch {
		return false;
	}
};
function replaceSync(tmp: string, file: string, aside: string): void {
	try {
		renameRetrySync(tmp, file);
		return;
	} catch (e) {
		if (!busy(e) || !isFileSync(file)) throw e;
	}
	renameRetrySync(file, aside);
	try {
		renameRetrySync(tmp, file);
	} catch (e) {
		try {
			fsSync.renameSync(aside, file);
		} catch {}
		throw e;
	}
	try {
		fsSync.rmSync(aside, { force: true });
	} catch {}
}

/**
 * Writes a file whole or not at all, flushed to the disk (see the top of this file). Makes its folder when it's
 * missing. Rejects (the old file as it was, no temporary file left) when the file can't be replaced.
 */
export async function writeFileAtomic(
	file: string,
	data: string | Uint8Array,
	options: WriteOptions = {}
): Promise<void> {
	const dir = path.dirname(file);
	await fs.mkdir(dir, { recursive: true });
	const tmp = `${file}.tmp`;
	try {
		const h = await fs.open(tmp, 'w', options.mode);
		try {
			await h.writeFile(data);
			await h.sync();
		} finally {
			await h.close();
		}
		await replace(tmp, file, `${file}.old`);
	} catch (e) {
		await fs.rm(tmp, { force: true }).catch(() => {});
		throw e;
	}
	await syncDir(dir);
}

/**
 * writeFileAtomic for the moments nothing async can finish (a window closing, Windows shutting down). Its own temporary
 * names, so it never shares one with an async write still on its way.
 */
export function writeFileAtomicSync(
	file: string,
	data: string | Uint8Array,
	options: WriteOptions = {}
): void {
	const dir = path.dirname(file);
	fsSync.mkdirSync(dir, { recursive: true });
	const tmp = `${file}.sync.tmp`;
	try {
		const fd = fsSync.openSync(tmp, 'w', options.mode);
		try {
			fsSync.writeFileSync(fd, data);
			fsSync.fsyncSync(fd);
		} finally {
			fsSync.closeSync(fd);
		}
		replaceSync(tmp, file, `${file}.sync.old`);
	} catch (e) {
		try {
			fsSync.rmSync(tmp, { force: true });
		} catch {}
		throw e;
	}
	syncDirSync(dir);
}

/** the names a write uses beside `file`: [temporary file, old file moved aside], for the async and the sync write */
const sideNames = (file: string): (readonly [string, string])[] => [
	[`${file}.tmp`, `${file}.old`],
	[`${file}.sync.tmp`, `${file}.sync.old`]
];

/**
 * After a crash in the middle of replace()'s move-aside: `file` is missing and the old one sits at `<file>.old`. The
 * temporary file is complete then (it is flushed before the old one is moved aside), so it takes the file's place;
 * without it the old file goes back. Anything else (the file is there, or nothing was moved aside) is left alone.
 * Never throws.
 */
export async function recover(file: string): Promise<void> {
	const there = (p: string): Promise<boolean> =>
		fs.access(p).then(
			() => true,
			() => false
		);
	try {
		if (await there(file)) return;
		for (const [tmp, aside] of sideNames(file)) {
			if (!(await there(aside))) continue;
			if (await there(tmp)) {
				await fs.rename(tmp, file);
				await fs.rm(aside, { force: true });
			} else await fs.rename(aside, file);
			return;
		}
	} catch {
		// a file that can't be put back stays as it is: the read then fails as it would have
	}
}
/** recover() for the reads that must finish before they return */
export function recoverSync(file: string): void {
	try {
		if (fsSync.existsSync(file)) return;
		for (const [tmp, aside] of sideNames(file)) {
			if (!fsSync.existsSync(aside)) continue;
			if (fsSync.existsSync(tmp)) {
				fsSync.renameSync(tmp, file);
				fsSync.rmSync(aside, { force: true });
			} else fsSync.renameSync(aside, file);
			return;
		}
	} catch {
		// as above
	}
}
