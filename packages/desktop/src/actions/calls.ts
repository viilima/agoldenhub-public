import {
	adminCan,
	APPS,
	askClaude,
	bucket,
	C_ROOT,
	clearLog,
	confirmBox,
	D,
	DEFAULT_ROOT,
	exeBase,
	exeOf,
	failMessage,
	findApp,
	findExe,
	findExeAnywhere,
	forgetUsage,
	ghFetch,
	helperAsk,
	installRoot,
	isHere,
	isRunning,
	lockDown,
	NOT_ELECTRON,
	noteOpened,
	readClaudeKey,
	readLog,
	runningKeys,
	save,
	saveClaudeKey,
	status,
	stopTracking,
	trackUse,
	ulog
} from '../core/index.js';
import {
	argBool,
	argStr,
	asString,
	createRouter,
	type CallTable,
	type HereApp,
	isDir,
	isRecord,
	readJson,
	isTrustedSender,
	isWebUrl,
	LNX,
	OSN,
	prop,
	sleep,
	spawnDetached,
	state,
	THIS_MACHINE,
	UI_URL
} from '../base/index.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { app, dialog, ipcMain, shell } from 'electron';
import { linux } from '../platform/index.js';
import { install } from './install.js';
import { uninstall } from './uninstall.js';
import { askClose, closeApp } from './processes.js';
import { applyMenu, applyStartup, iconPng } from './system.js';
/** is the program at this path running (false when that can't be told) */
const isOpen = (p: string): Promise<boolean> => isRunning(path.basename(p)).catch(() => false);
/** a file or folder pick-up pop-up, over the window when there is one */
const pick = (options: Electron.OpenDialogOptions): Promise<Electron.OpenDialogReturnValue> =>
	state.win ? dialog.showOpenDialog(state.win, options) : dialog.showOpenDialog(options);
const calls: CallTable = {
	status: (a) => status(argBool(a, 'fresh')),
	install: (a) => install(argStr(a, 'key'), argBool(a, 'all')),
	updateLog: async (a) => {
		if (argBool(a, 'clear')) {
			await clearLog();
			return '';
		}
		if (argStr(a, 'note')) {
			// one line in the log, whatever the page sends (a newline would make it look like more lines)
			ulog(
				`summary: ${argStr(a, 'note')
					.replace(/[\r\n]+/g, ' ')
					.slice(0, 2000)}`
			);
			return true;
		}
		return readLog(200);
	},
	// an error the page couldn't show (apps/app-store/svelte-app/src/lib/report.ts): one line in the same log, so a
	// packaged app without devtools still leaves a trace
	log: (a) => {
		const text = argStr(a, 'text')
			.replace(/[\r\n]+/g, ' ')
			.slice(0, 2000);
		if (text) ulog(`page error: ${text}`);
		return {};
	},
	// Settings → Claude: `{ key }` keeps it encrypted (core/secret.ts; '' deletes it), `{}` only asks whether there is
	// one. The key itself never goes back to the page.
	claudeKey: async (a) => {
		const key = prop(a, 'key');
		if (typeof key === 'string') await saveClaudeKey(key.trim());
		return { has: !!(await readClaudeKey()) };
	},
	// one Messages API request, sent from here with the kept key: `{ status, answer }` for the page to read
	claude: (a) => {
		const request = prop(a, 'request');
		if (!isRecord(request)) throw new Error('Nothing to ask Claude.');
		if (JSON.stringify(request).length > 200000) throw new Error('That request is too long.');
		return askClaude(request);
	},
	uninstall: (a) => uninstall(argStr(a, 'key')),
	open: async (a) => {
		const x = findApp(argStr(a, 'key'));
		const p = isHere(x) ? await findExe(x) : '';
		if (!isHere(x) || !p) throw new Error(`It isn't installed on this ${THIS_MACHINE}.`);
		noteOpened(x.key); // only a catalog key, once it is known to be installed here
		if (x.key === 'hub') return {};
		// already open: bring its window to the front instead of starting a second copy (which would only ask what to do)
		if (LNX) {
			// already open: Electron apps show their window when a second copy knocks ("--hidden" makes it leave quietly)
			if (await isOpen(p)) {
				if (NOT_ELECTRON.has(x.key))
					return {
						note: `${x.name} is already open (look for it in the tray).`
					};
				await linux.launch(p, ['--hidden']);
				return { front: true };
			}
			await linux.launch(p);
			return {};
		}
		if (await isOpen(p)) {
			// "1": its window is in front now. "2": it has a window but Windows wouldn't hand it the front. "0": no window (it sits in the tray).
			const front = () => helperAsk(`front|${exeBase(path.basename(p))}`, 3000).catch(() => null);
			const first = await front();
			if (first === '1') return { front: true }; // it had a window: raised, nothing else to do
			if (!NOT_ELECTRON.has(x.key)) {
				// In the tray: a second copy knocks ("--hidden" makes that copy leave quietly) and the open one shows its window.
				// The knock takes a moment (the .exe unpacks first), and the window it shows can't take the front by itself,
				// so the window is asked for again every half second until it is in front (10 seconds at most).
				const knocked =
					first === '2' ||
					spawnDetached(p, ['--hidden'], {}, (e) => {
						ulog(`open ${x.key}: ${e.message}`);
					});
				if (knocked) {
					(async () => {
						for (let i = 0; i < 20; i++) {
							await sleep(500);
							if ((await front()) === '1') return;
						}
						ulog(`open ${x.key}: its window didn't come to the front`);
					})().catch(() => {});
					return { front: true };
				}
			} else if (first === '2') return { front: true };
		}
		// "Run as administrator" (its card, off at first): Windows' own prompt asks first, every time
		if (D.admin?.[x.key] && adminCan(x.key).length && x.key !== 'hub' && !x.win.service) {
			const r = await helperAsk(`runas|${p}`, 120000).catch(() => '0');
			if (r === '1') return {};
			if (r === 'c')
				return {
					cancelled: true,
					note: `Cancelled in Windows' prompt: ${x.name} wasn't opened.`
				};
			throw new Error(`${x.name} couldn't be started as administrator.`);
		}
		const err = await shell.openPath(p);
		if (err) throw new Error(err);
		return {};
	},
	link: async (a) => {
		const url = argStr(a, 'url');
		if (isWebUrl(url)) await shell.openExternal(url);
		return {};
	},
	// an installed app's card: Open folder (where it's installed) and Files (where it saves its files: the folder chosen
	// in its Settings, else beside it, else its default or an earlier default that has them)
	folder: async (a) => {
		const x = findApp(argStr(a, 'key'));
		if (!isHere(x)) return {};
		const exe = await findExeAnywhere(x);
		if (!exe) throw new Error(`${x.name} isn't installed here.`);
		let d = path.dirname(exe);
		if (argStr(a, 'kind') === 'files') {
			// every place is looked at at once; the first in this order that has the folder wins
			const firstDir = async (dirs: string[]): Promise<string> => {
				const there = await Promise.all(dirs.map(isDir));
				return dirs[there.indexOf(true)] ?? '';
			};
			const savedDir = async (n: string): Promise<string> => {
				try {
					const j = await readJson(path.join(app.getPath('appData'), n, 'savedir.json'));
					return asString(prop(j, 'dir'));
				} catch {
					return '';
				}
			};
			const chosen = await firstDir(
				await Promise.all(
					[x.win.data, x.win.folder, x.name].filter((s): s is string => !!s).map(savedDir)
				)
			);
			const own = x.win.folder;
			d =
				chosen ||
				(await firstDir([
					path.join(path.dirname(exe), 'Files'),
					path.join(os.homedir(), 'aGolden', own, 'Files'),
					path.join(C_ROOT(), own, 'Files'),
					path.join(app.getPath('documents'), 'aGolden', own, 'Files')
				]));
			if (!d) return { note: `${x.name} hasn't saved any files yet.` };
		}
		const err = await shell.openPath(d);
		if (err) throw new Error(err);
		return {};
	},
	locate: async (a) => {
		const x = findApp(argStr(a, 'key'));
		if (!isHere(x)) return {};
		const r = await pick({
			title: `Where is ${x.win.exe}?`,
			properties: ['openFile'],
			filters: [{ name: 'Programs', extensions: [LNX ? 'AppImage' : 'exe'] }]
		});
		const chosen = r.filePaths[0];
		if (r.canceled || !chosen) return {};
		// only the app's own file: Open would run whatever is picked, and Uninstall would delete it
		if (path.basename(chosen).toLowerCase() !== x.win.exe.toLowerCase()) {
			const ok = await confirmBox({
				title: `Locate ${x.name}`,
				message: `${path.basename(chosen)} isn't ${x.win.exe}. Use it for ${x.name} anyway?`,
				detail: `Open runs this file as ${x.name}, and Uninstall deletes it. Pick ${x.win.exe} unless you renamed it yourself.`,
				buttons: ['Use it anyway', 'Cancel']
			});
			if (ok.response !== 0) return { cancelled: true };
		}
		D.paths[x.key] = chosen;
		state.exeMap = null;
		await save();
		if (LNX && D.menu) await linux.menuAdd(x, chosen, await iconPng(x.key));
		return {};
	},
	settings: async (a) => {
		if (typeof a['notify'] === 'boolean') D.notify = a['notify'];
		if (typeof a['startup'] === 'boolean') {
			D.startup = a['startup'];
			await applyStartup();
		}
		if (typeof a['shortcut'] === 'boolean') D.shortcut = a['shortcut'];
		if (typeof a['useTrack'] === 'boolean') {
			D.useTrack = a['useTrack'];
			if (D.useTrack) trackUse();
			else {
				stopTracking();
				forgetUsage();
			}
		}
		if (typeof a['menu'] === 'boolean' && LNX) {
			D.menu = a['menu'];
			await save();
			await applyMenu();
		}
		// an app's "Run as administrator" switch (its card): the page shows what that means first (its own pop-up) and sends
		// on only after "Turn it on"; an app that gains nothing from it has no switch
		const adminArg = a['admin'];
		if (adminArg && !LNX) {
			const req = isRecord(adminArg) ? adminArg : {};
			const x = findApp(argStr(req, 'key'));
			if (!isHere(x) || x.key === 'hub' || x.win.service) return {};
			const admin = bucket('admin');
			if (argBool(req, 'on') && adminCan(x.key).length) admin[x.key] = true;
			else delete admin[x.key];
			await save();
			return { admin: admin[x.key] };
		}
		// Settings → Install new apps in: a folder you pick, or "" for the default (C:\Users\<you>\aGolden). Apps already installed stay
		// where they are and are updated there; only new installs go to the new place.
		if (a['installDir'] === 'pick' && !LNX) {
			const r = await pick({
				title: 'Where should new apps be installed?',
				defaultPath: await installRoot(),
				buttonLabel: 'Install new apps here',
				properties: ['openDirectory', 'createDirectory']
			});
			const d = r.filePaths[0];
			if (!r.canceled && d) {
				D.installDir = path.resolve(d).toLowerCase() === DEFAULT_ROOT().toLowerCase() ? '' : d;
				state.rootOk = null;
				// a new, empty folder right in a drive (D:\aGolden): locked to this account like C:\aGolden
				try {
					if (
						D.installDir &&
						/^[a-z]:\\[^\\]+$/i.test(path.resolve(d)) &&
						!(await fs.readdir(d)).length
					)
						await lockDown(d);
				} catch {}
			}
		} else if (a['installDir'] === 'default') {
			D.installDir = '';
			state.rootOk = null;
		}
		await save();
		return {};
	}
};
/** a version as the page shows it (1, 1.2, 1.2.3 or 1.2.3.4) */
const VERSION = /^\d{1,6}(\.\d{1,6}){0,3}$/;
/** the message of one commit in GitHub's compare answer, '' when it has none */
const commitMessage = (c: unknown): string => asString(prop(prop(c, 'commit'), 'message'));
calls['changes'] = async (a) => {
	// only a repo of an app in the catalog, and versions that are only numbers and dots: nothing else reaches the URL
	const repo = argStr(a, 'repo'),
		from = argStr(a, 'from').replace(/^v/, ''),
		to = argStr(a, 'to').replace(/^v/, '');
	if (!APPS.some((x) => x.repo === repo)) throw new Error("That isn't an app in the list.");
	if (![from, to].every((v) => VERSION.test(v))) throw new Error("Those aren't two versions.");
	const r = await ghFetch(`${repo}/compare/v${from}...v${to}`);
	if (!r.ok)
		throw new Error(
			r.status === 404 ? "GitHub doesn't have one of those versions." : failMessage(r)
		);
	let j: unknown;
	try {
		j = await r.json();
	} catch {
		throw new Error("GitHub's answer wasn't a list of changes.");
	}
	const commits = prop(j, 'commits');
	const list: unknown[] = Array.isArray(commits) ? commits : [];
	return {
		commits: list
			.map(
				(c) =>
					commitMessage(c).split('\n\nCo-Authored-By')[0]?.split('\nClaude-Session')[0]?.trim() ??
					''
			)
			.filter((m) => m && !/^Merge /.test(m))
			.slice(-80)
	};
};
calls['running'] = async () => ({ keys: await runningKeys() });
const forceNote = (x: HereApp): string =>
	`It's ended right away, without saving anything it hasn't saved yet.${
		x.key === 'flipfuse' ? " A timer that's running on this PC stops." : ''
	}`;
/** the app a Stop / Force close is asked for; throws when it can't be stopped from here */
function stoppable(key: string, what: string): HereApp {
	const x = findApp(key);
	if (!isHere(x) || x.key === 'hub') throw new Error(`That can't be ${what} from here.`);
	if (x.win.service)
		throw new Error(`${x.name} runs as a Windows service: stop it from its own window.`);
	return x;
}
calls['stop'] = async (a) => {
	const x = stoppable(argStr(a, 'key'), 'stopped');
	const exe = await exeOf(x);
	if (!(await isRunning(exe))) return { note: `${x.name} isn't running.` };
	await askClose(exe);
	for (let i = 0; i < 12; i++) {
		await sleep(500);
		if (!(await isRunning(exe))) return { note: `${x.name} was stopped.` };
	}
	const r = await confirmBox({
		title: `Stop ${x.name}`,
		message: `${x.name} is still running. Force close it?`,
		detail: `It didn't close by itself (it may have only gone to the tray, next to the clock: quit it from there to close it the normal way). ${forceNote(x)}`,
		buttons: ['Force close', 'Leave it running']
	});
	if (r.response !== 0) return { cancelled: true, note: `${x.name} is still running.` };
	await closeApp(exe);
	return {
		note: (await isRunning(exe))
			? `${OSN} couldn't stop ${x.name} (it may need admin).`
			: `${x.name} was force closed.`
	};
};
calls['forceClose'] = async (a) => {
	const x = stoppable(argStr(a, 'key'), 'force closed');
	const exe = await exeOf(x);
	if (!(await isRunning(exe))) return { note: `${x.name} isn't running.` };
	const r = await confirmBox({
		title: `Force close ${x.name}`,
		message: `Force close ${x.name}?`,
		detail: forceNote(x),
		buttons: ['Force close', 'Cancel']
	});
	if (r.response !== 0) return { cancelled: true };
	const ok = await closeApp(exe);
	return {
		note: ok
			? `${x.name} was force closed.`
			: `${OSN} couldn't close ${x.name} (it may need admin).`
	};
};

/** The page's calls (window.HUBW.call in preload.cjs) arrive on the "hub" channel. */
export function registerCalls(): void {
	const route = createRouter(calls);
	ipcMain.handle('hub', (e, name, args) =>
		isTrustedSender(e, UI_URL) ? route(name, args) : { error: 'Not allowed' }
	);
}
export { calls };
