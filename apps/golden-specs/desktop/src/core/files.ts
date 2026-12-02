/* Saved reports: a file written into the save folder under a safe name that is never already taken, and the check
 * that a path the page sends back (to open or show) is one of the files in that folder. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { errorCode } from '../base/index.js';

/** the most a saved file may be (a report with its pictures is well under this) */
export const MAX_BYTES = 50 * 1024 * 1024;

/**
 * The only kinds of file the page saves (the report's picture and its text). Nothing else may be written or opened: a
 * page that could save `x.exe` and then open it could run any program.
 */
export const SAVE_TYPES: readonly string[] = ['.jpg', '.txt'];

/** is this a kind of file the page may save and open? (by its last extension, any case) */
export const allowedType = (name: string): boolean =>
	SAVE_TYPES.includes(path.extname(name).toLowerCase());

/** Windows' reserved device names, which can't be file names whatever their extension */
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;

/**
 * A file name from what the page suggests: no folder part, no character Windows refuses (\ / : * ? " < > | and control
 * characters become _), no leading dots, no trailing dots or spaces, at most its last 180 characters (the extension
 * stays), never a reserved device name; 'file' when nothing is left.
 */
export function safeName(name: string): string {
	const n = Array.from(name, (c) => (c.charCodeAt(0) < 32 || '\\/:*?"<>|'.includes(c) ? '_' : c))
		.join('')
		.slice(-180)
		.replace(/^[.\s]+/, '')
		.replace(/[.\s]+$/, '');
	if (!n) return 'file';
	return RESERVED.test(n) ? `_${n}` : n;
}

/** "report.html" → "report (2).html", "(3)"… */
const numbered = (name: string, i: number): string => {
	const ext = path.extname(name);
	return i < 2 ? name : `${name.slice(0, name.length - ext.length)} (${i})${ext}`;
};

/**
 * Writes `bytes` into `dir` (made when missing) under `name` made safe; a name already taken gets " (2)", " (3)"…
 * Never overwrites: the file is created only if nothing is there.
 * @returns the full path and the name it got
 */
export async function saveInto(
	dir: string,
	name: string,
	bytes: Uint8Array
): Promise<{ path: string; name: string }> {
	await fs.mkdir(dir, { recursive: true });
	const base = safeName(name);
	for (let i = 1; i < 10000; i++) {
		const n = numbered(base, i);
		const target = path.join(dir, n);
		try {
			await fs.writeFile(target, bytes, { flag: 'wx' });
			return { path: target, name: n };
		} catch (e) {
			if (errorCode(e) !== 'EEXIST') throw e;
		}
	}
	throw new Error('no free name');
}

/** is `child` below `parent` (not the same path, not beside it: "Files2" isn't inside "Files")? */
export function below(child: string, parent: string): boolean {
	const rel = path.relative(parent, child);
	const r = process.platform === 'win32' ? rel.toLowerCase() : rel;
	return !!r && r !== '..' && !r.startsWith(`..${path.sep}`) && !path.isAbsolute(r);
}

/** the same two paths (Windows: whatever their case)? */
export function samePath(a: string, b: string): boolean {
	const x = path.resolve(a),
		y = path.resolve(b);
	return process.platform === 'win32' ? x.toLowerCase() === y.toLowerCase() : x === y;
}

/**
 * Is `file` a file inside `dir`, once both are resolved on disk (so "..", and a link pointing out of the folder, don't
 * get through)? false for anything missing.
 */
export async function fileInside(file: string, dir: string): Promise<boolean> {
	if (!file || !path.isAbsolute(file)) return false;
	try {
		const [f, d] = await Promise.all([fs.realpath(file), fs.realpath(dir)]);
		return below(f, d) && (await fs.stat(f)).isFile();
	} catch {
		return false;
	}
}
