import {
	confirmBox,
	D,
	defaultPath,
	fileSig,
	findApp,
	findExe,
	folderKey,
	installRoot,
	isHere,
	isRunning,
	save,
	selfExe,
	ulog,
	ulogFile
} from '../core/index.js';
import {
	errorCode,
	errorMessage,
	exists,
	LNX,
	OSN,
	run,
	sleep,
	spawnDetached,
	state,
	sys32
} from '../base/index.js';
import type { HereApp, Latest } from '../base/index.js';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs/promises';
import { app } from 'electron';
import { replaceSelf, type Fetched as SelfFetched } from '@agoldenhub/desktop-kit/actions';
import { linux } from '../platform/index.js';
import { askClose, closeApp } from './processes.js';
import { download, progress } from './download.js';
import { startMenuShortcut } from './system.js';
import { tidyVersion } from '@agoldenhub/types';
/** aGoldenHub updated itself: it closes in a moment so the new copy can take over */
function quitSoon(): void {
	state.quitting = true;
	setTimeout(() => {
		app.quit();
	}, 400);
}
/** what the page shows after an install: a sentence */
interface InstallResult {
	note: string;
	/** nothing was changed: you chose to leave the app open */
	skipped?: boolean;
}
/** the downloaded, checked file and how to remove it again (tmpDir: the folder made for it, '' for a zip, which is
 * downloaded beside the install folder) */
type Fetched = SelfFetched;

// One install per app at a time: "Update all" and a single Update (or the tray and the page) can ask for the same app
// together, and two runs would share the zip's fixed temporary names. A second ask gets the first one's answer.
const inflight = new Map<string, Promise<InstallResult>>();
function install(key: string, all: boolean): Promise<InstallResult> {
	const running = inflight.get(key);
	if (running) return running;
	const job = installLogged(key, all).finally(() => {
		inflight.delete(key);
	});
	inflight.set(key, job);
	return job;
}
async function installLogged(key: string, all: boolean): Promise<InstallResult> {
	const t0 = Date.now(),
		L = D.latest[key] || {};
	ulog(`${key}: ${all ? 'update all' : 'update'} to ${L.version || '?'} starts`);
	try {
		const r = await installCore(key);
		ulog(`${key}: done in ${Math.round((Date.now() - t0) / 1000)} s · ${r.note}`);
		return r;
	} catch (e) {
		ulog(`${key}: FAILED after ${Math.round((Date.now() - t0) / 1000)} s · ${errorMessage(e)}`);
		throw e;
	}
}

/**
 * Downloads the release file and keeps it only when it is exactly the file GitHub lists for it: its SHA-256 and size,
 * from GitHub's hosts. A file GitHub gave no SHA-256 for is never installed (it may be run right after).
 */
async function fetchVerified(a: HereApp, L: Latest, zipped: boolean): Promise<Fetched> {
	const key = a.key;
	if (!L.url)
		throw new Error(
			`Couldn't find the ${OSN} file in the newest release. Click Check for updates and try again.`
		);
	if (!L.sha || !/^[0-9a-f]{64}$/.test(L.sha))
		throw new Error(
			"GitHub didn't give this file's SHA-256, so it isn't installed. Click Check for updates and try again."
		);
	// a zipped app's file is downloaded beside where it goes (the install folder), not into Temp. Anything else goes into
	// a new folder only this user can write to: a fixed name in a shared /tmp could be made first by someone else.
	const tmpDir = zipped ? '' : await fs.mkdtemp(path.join(os.tmpdir(), 'aGoldenHub-'));
	const tmp = zipped
		? path.join(path.dirname(path.dirname(await defaultPath(a))), `.${a.win.folder}-update.zip`)
		: path.join(tmpDir, a.win.exe);
	const drop = (): Promise<void> =>
		(tmpDir ? fs.rm(tmpDir, { recursive: true, force: true }) : fs.unlink(tmp)).catch(() => {});
	try {
		await fs.mkdir(path.dirname(tmp), { recursive: true });
		// it must be exactly the file GitHub lists for that release (size and SHA-256 checked on the way in), or it isn't used
		await download(key, L.url, tmp, { sha: L.sha, ...(L.size ? { size: L.size } : {}) });
		try {
			ulog(
				`${key}: downloaded ${path.basename(tmp)} (${(await fs.stat(tmp)).size} bytes, SHA-256 checked)`
			);
		} catch {}
	} catch (e) {
		await drop();
		throw e;
	}
	return { tmp, tmpDir, drop };
}

/** aGoldenHub replaces its own file with the new one and starts it again once this copy has quit */
async function updateSelf(f: Fetched, L: Latest): Promise<InstallResult> {
	const restarting = {
		note: 'aGoldenHub restarts with the new version in a few seconds.'
	};
	if (!selfExe) {
		await f.drop();
		throw new Error(
			`aGoldenHub can only update itself when it runs as its own ${
				LNX ? 'AppImage' : 'exe'
			} (not from the source).`
		);
	}
	await replaceSelf(f, {
		self: selfExe,
		name: 'aGoldenHub',
		version: L.version ?? '',
		tag: 'hub',
		log: ulog,
		logFile: ulogFile()
	});
	quitSoon();
	return restarting;
}

/** where the new file goes: over the copy found here, or (a new install, or a zip found outside its folder) the default */
async function targetFor(
	a: HereApp,
	zipped: boolean
): Promise<{ found: string; existing: string; target: string }> {
	const found = await findExe(a);
	// a zipped app replaces a whole folder: only one that already holds that app's folder (its resources beside the exe),
	// never the folder a single-file copy was sitting in (Downloads, the desktop): that one goes to the default place
	const existing =
		zipped &&
		found &&
		!(await exists(path.join(path.dirname(found), 'resources'))) &&
		path.basename(path.dirname(found)).toLowerCase() !== folderKey(a)
			? ''
			: found;
	return { found, existing, target: existing || (await defaultPath(a)) };
}

/** Windows: unpacks the zip with Windows' own tar.exe next to the app's folder; returns the unpacked app folder */
async function unpack(a: HereApp, zip: string, unz: string): Promise<string> {
	await fs.rm(unz, { recursive: true, force: true });
	await fs.mkdir(unz, { recursive: true });
	const { ok } = await run(sys32('tar.exe'), ['-xf', zip, '-C', unz], { timeout: 300000 });
	const top = path.join(unz, a.win.folder);
	if (!ok || !(await exists(path.join(top, a.win.exe)))) {
		await fs.rm(unz, { recursive: true, force: true });
		throw new Error(`Couldn't unpack ${a.win.zip} (Windows' tar.exe, part of Windows 10 and 11).`);
	}
	return top;
}

/** Puts the checked file in place (retrying while Windows still holds a just-closed exe); always drops the temporary files. */
async function place(a: HereApp, f: Fetched, target: string, zipped: boolean): Promise<void> {
	// zipped: unpacked beside the app's folder, then copied over it (its settings folder, in %APPDATA%, isn't touched)
	const unzRoot = path.join(path.dirname(path.dirname(target)), `.${a.win.folder}-new`);
	try {
		await fs.mkdir(path.dirname(target), { recursive: true });
		const from = zipped ? await unpack(a, f.tmp, unzRoot) : f.tmp;
		let lastErr: unknown = null;
		for (let i = 0; i < 20; i++) {
			try {
				if (LNX) await linux.place(from, target);
				else if (zipped) await fs.cp(from, path.dirname(target), { recursive: true, force: true });
				else await fs.copyFile(from, target);
				lastErr = null;
				break;
			} catch (e) {
				lastErr = e;
				if (!['EBUSY', 'EPERM', 'EACCES'].includes(errorCode(e))) throw e;
				if (i === 4) await closeApp(a.win.exe);
				await sleep(500);
			}
		}
		if (lastErr)
			throw new Error(
				LNX
					? `Couldn't replace ${a.name} (${errorCode(lastErr) || errorMessage(lastErr)}). Close it and click Update again.`
					: `Couldn't replace ${a.name}: Windows still has it open. Restart the PC and click Update again.`
			);
	} finally {
		await Promise.all([
			f.drop(),
			zipped && fs.rm(unzRoot, { recursive: true, force: true }).catch(() => {})
		]);
	}
}

/** starts the app again after an update closed it */
function reopen(a: HereApp, target: string): void {
	const failed = (e: Error): void => {
		ulog(`${a.key}: couldn't reopen it: ${e.message}`);
	};
	if (LNX) linux.launch(target).catch(failed);
	else spawnDetached(target, [], { cwd: path.dirname(target) }, failed);
}

/** the sentence the page shows once it's in place */
function doneNote(
	a: HereApp,
	L: Latest,
	target: string,
	updated: boolean,
	wasRunning: boolean
): string {
	if (updated)
		return `${a.name} is updated to ${tidyVersion(L.version)}.${
			wasRunning ? ' It was open, so it was closed and reopened.' : ''
		}`;
	if (LNX)
		return `${a.name} is installed in ${target}${
			D.menu
				? ' and added to your app menu.'
				: '. Open it from here, or turn on "Add apps to the app menu" in Settings.'
		}`;
	return `${a.name} is installed.${D.shortcut ? " It's in your Start menu." : ' Open it from here with Open.'}`;
}

/**
 * Closes an open app before its file is replaced: asked to close the normal way first (aGoldenTimer saves its timers'
 * end times, so they carry on), waited for up to 6 s, then force closed only if you say so in a box.
 */
async function closeForUpdate(
	a: HereApp,
	exe: string
): Promise<'not-running' | 'closed' | 'declined'> {
	if (!(await isRunning(exe))) return 'not-running';
	await askClose(exe);
	for (let i = 0; i < 12; i++) {
		await sleep(500);
		if (!(await isRunning(exe))) return 'closed';
	}
	const r = await confirmBox({
		title: `Update ${a.name}`,
		message: `${a.name} is still open. Close it to update?`,
		detail:
			"It didn't close by itself (it may have only gone to the tray, next to the clock). Anything not saved in it is lost. It opens again once it's updated.",
		buttons: ['Close and update', 'Not now']
	});
	if (r.response !== 0) return 'declined';
	await closeApp(exe);
	return 'closed';
}

async function installCore(key: string): Promise<InstallResult> {
	const a = findApp(key);
	if (!isHere(a)) throw new Error(`There's no ${OSN} version of that app.`);
	const zipped = !LNX && !!a.win.zip;
	if (key === 'hub' && zipped) throw new Error("aGoldenHub's own update can't be a zip.");
	// aGoldenTimer saves its timers with their end times, so it's closed and reopened like the others: they carry on.
	// It's first asked to close the normal way, so it saves the very last change, then ended if it's still there.
	const L = D.latest[key] || {};
	if (!LNX) await installRoot(true); // C:\Users\<you>\aGolden made now, if it's the place and isn't there yet
	const fetched = await fetchVerified(a, L, zipped);
	if (key === 'hub') return updateSelf(fetched, L);

	const { found, existing, target } = await targetFor(a, zipped);
	// an open app is asked to close the normal way (so it saves its last change), and only force closed when you say so
	const closed = found ? await closeForUpdate(a, path.basename(found)) : 'not-running';
	if (closed === 'declined') {
		await fetched.drop();
		return { skipped: true, note: `${a.name} is still open, so it wasn't updated` };
	}
	const wasRunning = closed === 'closed';
	if (wasRunning) progress(key, 100, `Closed ${a.name}, replacing it…`);
	ulog(
		`${key}: ${wasRunning ? 'was open (closed) · ' : ''}replacing ${target}${
			found && found !== target ? ` (found at ${found})` : ''
		}`
	);
	await place(a, fetched, target, zipped);

	D.paths[key] = target;
	D.installedVer[key] = {
		version: L.version ?? '',
		path: target,
		sig: LNX ? await fileSig(target) : undefined
	};
	delete D.notified[key];
	state.exeMap = null;
	await save();
	try {
		const st = await fs.stat(target);
		ulog(
			`${key}: ${target} is now ${st.size} bytes, changed ${new Date(st.mtimeMs).toISOString()}`
		);
	} catch (e) {
		ulog(`${key}: can't read the new file: ${errorMessage(e)}`);
	}
	if (wasRunning) reopen(a, target);
	// Windows: only when "Add a Start-menu shortcut when installing an app" is on (Linux: only when "Add apps to the app
	// menu" is on, checked inside)
	if ((!existing && D.shortcut) || LNX) await startMenuShortcut(a, target);
	return { note: doneNote(a, L, target, !!existing, wasRunning) };
}

export { install };
