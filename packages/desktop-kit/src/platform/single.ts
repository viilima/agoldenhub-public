/* One copy at a time (same file in every Windows app that uses it).
 * The first copy takes Electron's lock and notes its process id. A second copy doesn't start: it shows a message
 * saying the app is already open, with a choice to force-close the other copy and open this one instead.
 * Use first in start():   if (!claim(app, "aGoldenHub")) return; */
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { BrowserWindow, dialog, type App } from 'electron';
import {
	errorCode,
	fill as tt,
	isRecord,
	readJson,
	readJsonSync,
	run,
	serial,
	START_HIDDEN,
	sys32,
	writeFileAtomic
} from '../base/index.js';
import { file as ownFile } from './self.js';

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
async function nameOf(pid: number): Promise<string> {
	// the program a process id belongs to, so a reused id never kills something else
	if (process.platform === 'linux') {
		// the program file first: `comm` is the main thread's name, which a program may rename (Node: "node-MainThread")
		try {
			return path.basename(await fs.readlink(`/proc/${pid}/exe`)).toLowerCase();
		} catch {}
		try {
			return (await fs.readFile(`/proc/${pid}/comm`, 'utf8')).trim().toLowerCase();
		} catch {
			return '';
		}
	}
	const { ok, out } = await run(
		sys32('tasklist.exe'),
		['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'],
		{
			timeout: 8000
		}
	);
	const m = ok ? /^"([^"]+)"/.exec(out.trim()) : null;
	return m?.[1]?.toLowerCase() ?? '';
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
/** The copy that is running, as the first one wrote it. */
const readOther = (app: App): Promise<Other> => readJson(pidFile(app)).then(asOther, () => null);

export function claim(app: App, name: string): boolean {
	if (app.requestSingleInstanceLock()) {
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
				if (asOther(readJsonSync(pidFile(app)))?.pid === process.pid)
					fsSync.unlinkSync(pidFile(app));
			} catch {}
		});
		return true;
	}
	// a second copy: the rest of start() doesn't run. Ask what to do, then leave.
	// started by Windows at sign-in (--hidden) while a copy already runs: nothing to ask, just leave quietly
	if (START_HIDDEN) {
		app.exit(0);
		return false;
	}
	app.on('window-all-closed', () => {}); // closing the hidden owner window must not quit before the choice is carried out
	void app.whenReady().then(async () => {
		const other = await readOther(app);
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
		if (r.response === 1) {
			const pid = other?.pid;
			// only a process still running the program the pid file names is ended: an old file without one, or an id
			// another program has since been given, is never killed
			const exe = other?.exe ?? '';
			const its = pid && pid !== process.pid && exe && alive(pid) ? await nameOf(pid) : '';
			if (
				pid &&
				its &&
				(its === exe || (process.platform === 'linux' && exe.slice(0, 15) === its))
			) {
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
				for (let i = 0; i < 50 && alive(pid); i++)
					await new Promise<void>((res) => setTimeout(res, 100));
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
				} else {
					await fs.unlink(pidFile(app)).catch(() => {});
					// start again from the file you opened (a portable .exe runs from a temporary copy)
					app.relaunch({
						execPath: (await ownFile()) || process.execPath,
						args: process.argv.slice(1)
					});
				}
			} else {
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
		}
		app.exit(0);
	});
	return false;
}
