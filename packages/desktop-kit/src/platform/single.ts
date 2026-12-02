/* One copy at a time (same file in every Windows app that uses it).
 * The first copy takes Electron's lock and notes its process id. A second copy doesn't start: it shows a message
 * saying the app is already open, with a choice to force-close the other copy and open this one instead.
 * When the lock is taken but no other copy is really running (one that is still closing, or that ended without
 * cleaning up), it waits up to about 6 seconds for the lock and opens, without asking.
 * Use first in start():   if (!claim(app, "aGoldenHub")) return; */
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { BrowserWindow, dialog, type App } from 'electron';
import {
	errorCode,
	fill as tt,
	isRecord,
	readJsonSync,
	run,
	serial,
	START_HIDDEN,
	sys32,
	writeFileAtomic
} from '../base/index.js';
import { file as ownFile } from './self.js';

/** the argument a copy started again by claim() carries, so it is started again at most once */
const AGAIN = '--single-again';
/** how long a second copy waits for the lock when no other copy is really running: TRIES × NAP ms (about 6 s) */
const TRIES = 24,
	NAP = 250;

function pidFile(app: App): string {
	return path.join(app.getPath('userData'), 'running.json');
}
function alive(pid: number): boolean {
	try {
		process.kill(pid, 0);
		return true;
	} catch (e) {
		return errorCode(e) === 'EPERM';
	}
}
/** the program a process id belongs to (lower case), so a reused id never kills something else; '' when unknown */
function nameOf(pid: number): string {
	if (process.platform === 'linux') {
		// the program file first: `comm` is the main thread's name, which a program may rename (Node: "node-MainThread")
		try {
			return path.basename(fsSync.readlinkSync(`/proc/${pid}/exe`)).toLowerCase();
		} catch {}
		try {
			return fsSync.readFileSync(`/proc/${pid}/comm`, 'utf8').trim().toLowerCase();
		} catch {
			return '';
		}
	}
	// synchronous: it is also asked while claim() waits for the lock, before anything else of the app has started
	try {
		const out = execFileSync(sys32('tasklist.exe'), ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], {
			windowsHide: true,
			encoding: 'utf8',
			timeout: 8000
		});
		return /^"([^"]+)"/.exec(out.trim())?.[1]?.toLowerCase() ?? '';
	} catch {
		return '';
	}
}

type Other = { pid?: number; exe?: string } | null;
/** the pid file's content, narrowed: { pid, exe } (either may be missing in an old file) */
function asOther(j: unknown): Other {
	if (!isRecord(j)) return null;
	return {
		...(typeof j['pid'] === 'number' ? { pid: j['pid'] } : {}),
		...(typeof j['exe'] === 'string' ? { exe: j['exe'] } : {})
	};
}
/** the copy that is running, as the first one wrote it */
function readOther(app: App): Other {
	try {
		return asOther(readJsonSync(pidFile(app)));
	} catch {
		return null;
	}
}
/**
 * The other copy, when it is really running: running.json names a live process (not this one) of the same program
 * (an old file without a program name counts by its id alone). Otherwise null.
 */
function liveOther(app: App): { pid: number; named: boolean } | null {
	const other = readOther(app);
	const pid = other?.pid;
	if (!pid || pid === process.pid || !alive(pid)) return null;
	if (!other.exe) return { pid, named: false };
	const its = nameOf(pid);
	// Linux keeps only the first 15 characters of a program's name in /proc/<pid>/comm
	const same =
		its === other.exe || (process.platform === 'linux' && other.exe.slice(0, 15) === its);
	return same ? { pid, named: true } : null;
}
/** waits without giving up the thread: claim() must answer before the rest of start() runs (nothing is shown yet) */
const nap = (ms: number): void => {
	try {
		Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
	} catch {}
};

/** this copy has the lock: it notes itself in running.json and removes the file when it quits */
function own(app: App): true {
	// written now and again once ready (userData can move when the app sets its name); never two writes at once
	const write = serial(() =>
		writeFileAtomic(
			pidFile(app),
			JSON.stringify({
				pid: process.pid,
				exe: path.basename(process.execPath).toLowerCase(),
				at: Date.now()
			})
		)
	);
	void write();
	void app.whenReady().then(write);
	app.on('will-quit', () => {
		// synchronous on purpose: the process ends right after 'will-quit', so an async delete might never happen
		try {
			if (asOther(readJsonSync(pidFile(app)))?.pid === process.pid) fsSync.unlinkSync(pidFile(app));
		} catch {}
	});
	return true;
}

/**
 * The lock is taken but no other copy is really running (it is still closing, or it ended without cleaning up): the
 * lock is asked for again for up to about 6 s, and this copy simply opens once it is free. Gives up early when a copy
 * that really runs appears.
 */
function waitForLock(app: App): boolean {
	if (liveOther(app)) return false;
	for (let i = 0; i < TRIES; i++) {
		nap(NAP);
		if (app.requestSingleInstanceLock()) return true;
		if (i % 4 === 3 && liveOther(app)) return false;
	}
	return false;
}

/** Ends the other copy and starts this one again; or says it couldn't. */
async function forceClose(app: App, name: string, pid: number): Promise<void> {
	let killed = true;
	if (process.platform === 'linux') {
		try {
			process.kill(pid, 'SIGKILL');
		} catch {
			killed = false;
		}
	} else {
		killed = (await run(sys32('taskkill.exe'), ['/PID', String(pid), '/T', '/F'])).ok;
	}
	for (let i = 0; i < 50 && alive(pid); i++) await new Promise<void>((res) => setTimeout(res, 100));
	if (!killed || alive(pid)) {
		// refused (the open copy runs as administrator): leave its pid file alone
		await dialog.showMessageBox({
			type: 'warning',
			title: name,
			message: tt("The open copy couldn't be closed."),
			detail: tt(
				'The open copy runs as administrator; close it from its tray icon (right-click → Quit), then open {1} again.',
				name
			),
			buttons: [tt('OK')]
		});
		return;
	}
	await fs.unlink(pidFile(app)).catch(() => {});
	// start again from the file you opened (a portable .exe runs from a temporary copy)
	app.relaunch({ execPath: (await ownFile()) || process.execPath, args: process.argv.slice(1) });
}

export function claim(app: App, name: string): boolean {
	if (app.requestSingleInstanceLock() || waitForLock(app)) return own(app);
	// a second copy: the rest of start() doesn't run. Ask what to do, then leave.
	// started by Windows at sign-in (--hidden) while a copy already runs: nothing to ask, just leave quietly
	if (START_HIDDEN) {
		app.exit(0);
		return false;
	}
	app.on('window-all-closed', () => {}); // closing the hidden owner window must not quit before the choice is carried out
	void app.whenReady().then(async () => {
		const owner = new BrowserWindow({
			show: false,
			alwaysOnTop: true,
			skipTaskbar: true,
			width: 1,
			height: 1
		});
		const r = await dialog.showMessageBox(owner, {
			type: 'info',
			title: name,
			noLink: true,
			defaultId: 0,
			cancelId: 2,
			message: tt('{1} is already open.', name),
			detail: tt(
				'Only one copy can run at a time. Close the other one first (it may be in the system tray, next to the clock), or force it to close and open this one.'
			),
			buttons: [tt('Show the open one'), tt('Force close it and open this one'), tt('Cancel')]
		});
		try {
			owner.destroy();
		} catch {}
		const other = r.response === 2 ? null : liveOther(app);
		if (r.response !== 2 && !other && !process.argv.includes(AGAIN)) {
			// gone while the question was showing: open this one (from the file you opened; once only)
			app.relaunch({
				execPath: (await ownFile()) || process.execPath,
				args: [...process.argv.slice(1), AGAIN]
			});
		} else if (r.response === 1) {
			// only a process still running the program running.json names is ended: an old file without one ends nothing
			if (other?.named) await forceClose(app, name, other.pid);
			else
				await dialog.showMessageBox({
					type: 'warning',
					title: name,
					message: tt("The other copy couldn't be found."),
					detail: tt(
						'Close it from the system tray (right-click its icon → Quit), or end it in Task Manager, then open {1} again.',
						name
					),
					buttons: [tt('OK')]
				});
		}
		app.exit(0);
	});
	return false;
}
