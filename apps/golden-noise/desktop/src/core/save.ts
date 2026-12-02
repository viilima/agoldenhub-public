/* Writing the sound file where the user chose (a USB key, often): the page hands over a block a piece at a time
 * (append), then asks for it to be written N times in a row (flush), so a file of several GB is written from a few
 * minutes of sound. One file at a time.
 * Errors are codes the page explains: full (disk full), toobig (FAT32 takes no file over 4 GB), write, open,
 * stopped (cancelled while writing). */
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import { errorCode } from '../base/index.js';

// A plain file descriptor, not a FileHandle: abandonSync must close it synchronously, and a FileHandle closed that way
// is closed again when it is garbage-collected, by then perhaps another file's descriptor.
const openFd = (file: string): Promise<number> =>
	new Promise((resolve, reject) => {
		fsSync.open(file, 'w', (e, fd) => {
			if (e) reject(e);
			else resolve(fd);
		});
	});
const writeFd = (fd: number, data: Buffer, offset: number, length: number): Promise<number> =>
	new Promise((resolve, reject) => {
		fsSync.write(fd, data, offset, length, null, (e, written) => {
			if (e) reject(e);
			else resolve(written);
		});
	});
const done =
	(resolve: () => void, reject: (e: unknown) => void) =>
	(e: NodeJS.ErrnoException | null): void => {
		if (e) reject(e);
		else resolve();
	};
const syncFd = (fd: number): Promise<void> =>
	new Promise((resolve, reject) => {
		fsSync.fsync(fd, done(resolve, reject));
	});
const closeFd = (fd: number): Promise<void> =>
	new Promise((resolve, reject) => {
		fsSync.close(fd, done(resolve, reject));
	});

export type SaveError = 'full' | 'toobig' | 'write' | 'open' | 'stopped';
export type SaveAnswer = Record<string, never> | { path: string } | { error: SaveError };

/** what a failed write means for the person */
export function writeErrorCode(e: unknown): SaveError {
	const code = errorCode(e);
	if (code === 'ENOSPC') return 'full';
	if (code === 'EFBIG') return 'toobig';
	return 'write';
}

interface Session {
	file: string;
	fd: number;
	/** the pieces appended since the last flush */
	pending: Buffer[];
	/** cancelled: a flush on its way stops at its next write */
	stop: boolean;
	/** the flush on its way, if any (cancel waits for it before deleting the file) */
	busy: Promise<unknown> | null;
}
let current: Session | null = null;
/** the last file finished (saveShow) */
let last = '';

/** the file written last, '' before the first one */
export const lastSaved = (): string => last;
/** a file is being written */
export const saving = (): boolean => current !== null;

/** a begin is on its way (a second one at the same time is refused: both would open, one file left open) */
let opening = false;

/**
 * Opens `file` for writing (made or emptied). An unfinished file from before is deleted first. Refused ('open')
 * while another begin is still opening its file.
 */
export async function begin(file: string): Promise<SaveAnswer> {
	if (opening) return { error: 'open' };
	opening = true;
	try {
		await cancel();
		current = { file, fd: await openFd(file), pending: [], stop: false, busy: null };
		return { path: file };
	} catch {
		return { error: 'open' };
	} finally {
		opening = false;
	}
}

/** the next piece of the block */
export function append(bytes: Uint8Array): SaveAnswer {
	if (!current) return { error: 'write' };
	current.pending.push(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
	return {};
}

/** writes all of `data` at the end of the file (a write may take only part of it) */
async function writeAll(fd: number, data: Buffer): Promise<void> {
	let written = 0;
	while (written < data.length) {
		const now = await writeFd(fd, data, written, data.length - written);
		if (now <= 0) throw new Error('nothing written');
		written += now;
	}
}

/**
 * Writes the pieces appended since the last flush `times` times in a row, then forgets them. `onPercent` hears each new
 * whole percent when there is more than one round.
 */
export async function flush(times: number, onPercent: (pct: number) => void): Promise<SaveAnswer> {
	const s = current;
	if (!s) return { error: 'write' };
	const data = Buffer.concat(s.pending);
	s.pending = [];
	const run = async (): Promise<SaveAnswer> => {
		let last = -1;
		for (let k = 0; k < times; k++) {
			if (s.stop) return { error: 'stopped' };
			await writeAll(s.fd, data);
			const pct = Math.floor(((k + 1) * 100) / times);
			if (times > 1 && pct !== last) {
				last = pct;
				onPercent(pct);
			}
		}
		return {};
	};
	const job = run().catch((e: unknown): SaveAnswer => ({ error: writeErrorCode(e) }));
	s.busy = job;
	const answer = await job;
	s.busy = null;
	return answer;
}

/** Finishes the file: on the disk (not just in a cache: a USB key may be pulled out next), closed. */
export async function end(): Promise<SaveAnswer> {
	const s = current;
	if (!s) return { error: 'write' };
	current = null;
	// a flush on its way finishes first: closing under it would cut the file short
	await s.busy;
	try {
		await syncFd(s.fd);
	} catch {}
	try {
		await closeFd(s.fd);
	} catch {
		return { error: 'write' };
	}
	last = s.file;
	return { path: s.file };
}

/** Stops the file being written and deletes it. Nothing to do once it is finished, or when nothing is open. */
export async function cancel(): Promise<SaveAnswer> {
	const s = current;
	if (!s) return {};
	current = null;
	s.stop = true;
	await s.busy;
	await closeFd(s.fd).catch(() => {});
	await fs.unlink(s.file).catch(() => {});
	return {};
}

/** The app is quitting with a file half written: closed and deleted now (synchronous: the process ends next). */
export function abandonSync(): void {
	const s = current;
	if (!s) return;
	current = null;
	s.stop = true;
	try {
		fsSync.closeSync(s.fd);
	} catch {}
	try {
		fsSync.unlinkSync(s.file);
	} catch {}
}
