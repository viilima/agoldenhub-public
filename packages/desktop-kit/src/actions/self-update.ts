/* An app replacing its own file (its portable .exe or AppImage) with a newer one it has downloaded and checked, then
 * starting again. Linux: the new AppImage is swapped in now (a running AppImage can be replaced) and started 2 s after
 * this copy has quit. Windows: a running .exe can't be replaced, so a small script waits for this copy to quit, copies
 * the new file over it, starts it, and removes its own folder. The caller quits right after.
 * Either way the old file is kept beside it as <file>.old, and the new copy, once it has started, writes <file>.ok
 * (confirmStarted(), called at start-up). No .ok within a minute (it crashed, hung or quit): the new copy is ended, the
 * old file put back and started again. */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { cmdSafe, LNX, spawnDetached, sys32 } from '../base/index.js';
import { ChecksumError, download, isGitHubHost } from '../core/index.js';
import { file, linux } from '../platform/index.js';

/** how long the new copy has to say it started (seconds) */
export const START_WAIT = 60;

/** the downloaded, checked file: in a folder of its own (`tmpDir`), and how to remove both again */
export interface Fetched {
	tmp: string;
	tmpDir: string;
	drop: () => Promise<void>;
}

export interface ReplaceOptions {
	/** this app's own file (the portable .exe or the AppImage): what is replaced */
	self: string;
	/** the app's name, for the script's file name and the messages */
	name: string;
	/** the version going in, for the log */
	version: string;
	/** the log lines' tag ("hub: …") */
	tag: string;
	/** a line for the app's log */
	log: (line: string) => void;
	/** the app's log file, which the Windows script appends to once it has run ('' for none) */
	logFile: string;
}

/**
 * Puts `f` in place of this app's own file and has it started again once this copy has quit. Rejects (with the
 * download dropped) when it can't; the caller quits on success.
 */
export async function replaceSelf(f: Fetched, o: ReplaceOptions): Promise<void> {
	if (LNX) {
		try {
			await keepOld(o);
			await linux.place(f.tmp, o.self);
		} finally {
			await f.drop();
		}
		await linux.restartInto(o.self, START_WAIT);
		return;
	}
	// Windows: every path goes into the script between double quotes, where a % or a " can't be escaped.
	const script = path.join(f.tmpDir, `${o.name}-update.cmd`),
		lg = o.logFile;
	if (![f.tmp, o.self, lg, f.tmpDir].every(cmdSafe)) {
		await f.drop();
		throw new Error(
			`${o.name} can't update itself from a folder whose name has a % or a " in it. Move it, then try again.`
		);
	}
	o.log(`${o.tag}: restarting into ${o.version || '?'} (${o.self})`);
	await fs.writeFile(script, updateScript(f, o.self, lg, o.tag).join('\r\n'));
	const started = spawnDetached(
		process.env['ComSpec'] || sys32('cmd.exe'),
		['/c', script],
		{ windowsHide: true },
		(e) => {
			o.log(`${o.tag}: the update script didn't start: ${e.message}`);
		}
	);
	if (!started) {
		await f.drop();
		throw new Error(`${o.name} couldn't start its update. Try again.`);
	}
}

/** Linux: the running AppImage copied to <file>.old before the new one goes in (without it, nothing to go back to) */
async function keepOld(o: ReplaceOptions): Promise<void> {
	try {
		await fs.copyFile(o.self, `${o.self}.old`);
	} catch (e) {
		o.log(`${o.tag}: couldn't keep the old copy, so a failed start can't be undone: ${String(e)}`);
	}
}

/**
 * The Windows script's lines: keep the old .exe as .old, wait for this copy to quit (up to a minute) and copy the new
 * one over it (put the old one back if that never works), start it, and wait up to START_WAIT s for its .ok: none,
 * and it is ended and the old one put back and started. Then tidy up.
 */
export function updateScript(f: Fetched, self: string, logFile: string, tag: string): string[] {
	const logged = (line: string): string[] => (logFile ? [`>>"${logFile}" echo ${line}`] : []);
	const old = `"${self}.old"`,
		ok = `"${self}.ok"`;
	return [
		'@echo off',
		`del /f /q ${ok} >nul 2>&1`,
		// a running .exe can be read: the copy to go back to is made before anything is written over
		`copy /y "${self}" ${old} >nul 2>&1 || set noold=1`,
		'set tries=0',
		':wait',
		'timeout /t 1 /nobreak >nul',
		`copy /y "${f.tmp}" "${self}" >nul 2>&1 && goto run`,
		'set /a tries+=1',
		'if %tries% lss 60 goto wait',
		...logged(`%date% %time%  ${tag}: COULDN'T REPLACE the exe after 60 tries (still open?)`),
		`if not defined noold copy /y ${old} "${self}" >nul 2>&1`,
		`start "" "${self}"`,
		'goto tidy',
		':run',
		...logged(`%date% %time%  ${tag}: replaced after %tries% tries, starting it`),
		`start "" "${self}"`,
		'if defined noold goto tidy',
		'set waited=0',
		':check',
		'timeout /t 1 /nobreak >nul',
		`if exist ${ok} goto tidy`,
		'set /a waited+=1',
		`if %waited% lss ${START_WAIT} goto check`,
		...logged(`%date% %time%  ${tag}: THE NEW VERSION DIDN'T START: putting the old one back`),
		`taskkill /f /t /im "${path.win32.basename(self)}" >nul 2>&1`,
		'timeout /t 2 /nobreak >nul',
		`copy /y ${old} "${self}" >nul 2>&1`,
		`start "" "${self}"`,
		':tidy',
		`del /f /q ${old} ${ok} >nul 2>&1`,
		// the script sits in the folder it removes: cmd has read it by then, and Windows lets the folder go once it ends
		`rmdir /s /q "${f.tmpDir}"`
	];
}

/**
 * Called once at start-up, after the window is up: when this copy was just put in place by an update (its <file>.old
 * is there), it says it started (<file>.ok), so the update doesn't put the old one back. Never rejects.
 */
export async function confirmStarted(self?: string): Promise<void> {
	try {
		const own = self ?? (await file());
		if (!own) return;
		await fs.access(`${own}.old`);
		await fs.writeFile(`${own}.ok`, '');
	} catch {}
}

export { ChecksumError };

/** a SHA-256 as GitHub lists it once "sha256:" is taken off */
const isSha256 = (s: string): boolean => /^[0-9a-f]{64}$/i.test(s);

/**
 * Downloads `url` into a new folder only this user can write to (never a fixed name in a shared temp folder) as
 * `fileName`, and keeps it only when it is exactly the file GitHub lists: SHA-256 `sha` and, when given, `size` bytes,
 * from a GitHub host (every redirect included). A file without a listed SHA-256 is refused.
 */
export async function fetchChecked(
	url: string,
	sha: string,
	o: {
		name: string;
		fileName: string;
		size?: number;
		headers?: Record<string, string>;
		onPercent?: (pct: number) => void;
		/** the hosts the file may come from (default: GitHub's) */
		allowHost?: (host: string) => boolean;
	}
): Promise<Fetched> {
	if (!isSha256(sha))
		throw new ChecksumError(
			"GitHub didn't give this file's SHA-256, so it isn't installed. Try again in a minute."
		);
	const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), `${o.name}-`));
	const tmp = path.join(tmpDir, o.fileName);
	const drop = (): Promise<void> => fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
	try {
		await download(url, tmp, {
			expect: { sha, ...(o.size ? { size: o.size } : {}) },
			allowHost: o.allowHost ?? isGitHubHost,
			...(o.headers ? { headers: o.headers } : {}),
			...(o.onPercent ? { onPercent: o.onPercent } : {})
		});
	} catch (e) {
		await drop();
		throw e;
	}
	return { tmp, tmpDir, drop };
}
