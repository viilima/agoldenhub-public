/* The window and the tray icon of an aGolden app: "Minimize to the system tray", "Close to the system tray" and "Ask
 * before quitting", all off until you turn them on (the switches are the page's, aGoldenHub's
 * TrayRows (@agoldenhub/svelte-components), which talks to this file through window.trayOpt, preload.cjs).
 * On: the minimize button / the X hides the window next to the clock instead of the taskbar / instead of quitting.
 * Ask before quitting: the X (when it doesn't close to the tray) and Quit (from the tray icon) ask "Quit <app>?" first.
 * The choice is kept in tray.json beside the app's other data. An app that makes its own tray icon (aGoldenHub's tray-menu.ts)
 * passes it in, so one is only made here as a last resort, when the window is about to be hidden with no icon to bring it
 * back. */
import path from 'node:path';
import { execFile } from 'node:child_process';
import { trayIcon } from './tray-icon.js';
import { app, ipcMain, Menu, shell, Tray } from 'electron';
import type { BrowserWindow } from 'electron';
import {
	asBoolean,
	asString,
	isRecord,
	isTrustedSender,
	readJson,
	serial,
	sys32,
	writeFileAtomic
} from '../base/index.js';
import { box, parseRegQuery, self } from '../platform/index.js';
import { wire as wireDanger, type DangerOptions, type Extension } from './danger.js';
import { placement, readPlacement } from './placement.js';

let ask = false,
	asked = false,
	on = false,
	closeOn = false,
	name = '',
	/** the page's URL: the only sender the tray-opt channel answers (attach()) */
	pageUrl = '',
	/** the app's icon file, for the tray icon made here as a last resort (attach()) */
	icon = '';
let own: Tray | null = null,
	win: BrowserWindow | null = null,
	appTray: () => Tray | null = () => null,
	/** the app makes its own tray icon (attach()'s `tray`) or asked for `lastResortIcon`: one is made here only as a last resort */
	appManaged = false,
	/** Start with Windows / at sign-in, when the app offers it on this channel (attach()'s `startAtSignIn`) */
	startOpt: StartAtSignIn | null = null;
const file = (): string => path.join(app.getPath('userData'), 'tray.json');
async function load(): Promise<void> {
	let j: Record<string, unknown> = {};
	try {
		const saved = await readJson(file());
		if (isRecord(saved)) j = saved;
	} catch {}
	on = !!j.min;
	closeOn = !!j.close;
	ask = !!j.ask;
}
/** tray.json follows the switches; two quick changes never write over each other out of order */
const saveOptions = serial(() =>
	writeFileAtomic(file(), JSON.stringify({ min: on, close: closeOn, ask }))
);
/** resolves once the tray.json writes asked for so far are done (the quit waits for it) */
export const trayWritten = (): Promise<void> => saveOptions.idle();
/* "Quit <app>?" when Ask before quitting is on: true to go on. The question is the app's own pop-up (platform/popup.ts),
 * which answers later: this first call says "not yet" (the quit stops) and asks; Quit then quits for real (app.quit()),
 * and that quit doesn't ask again. While the question is open, another quit is held back without a second question. */
let asking = false;
function okToQuit(): boolean {
	if (!ask || asked) return true;
	if (asking) return false;
	asking = true;
	const parent = win && !win.isDestroyed() && win.isVisible() ? win : null;
	box(
		parent,
		{
			type: 'question',
			title: name,
			message: `Quit ${name}?`,
			detail: 'Settings → Ask before quitting turns this question off.',
			buttons: ['Quit', 'Cancel'],
			defaultId: 0,
			cancelId: 1
		},
		{ themeFrom: win } // a hidden window still knows the theme
	).then(
		(r) => {
			asking = false;
			if (r.response !== 0) return;
			asked = true;
			app.quit();
		},
		() => {
			asking = false;
		}
	);
	return false;
}
function show(): void {
	if (!win || win.isDestroyed()) return;
	if (win.isMinimized()) win.restore();
	win.show();
	win.focus();
}
// The hub makes its tray icon a moment after its window: this one must never be added beside it. An icon is only
// made here as a last resort, at the moment the window is about to be hidden with no icon to bring it back.
function sync(lastResort?: boolean): void {
	const theirs = appTray();
	const want = on || closeOn;
	if (own && (theirs || !want)) {
		try {
			own.destroy();
		} catch {}
		own = null;
	}
	if (want && !theirs && !own && (!appManaged || lastResort)) {
		try {
			const mine = new Tray(trayIcon(icon));
			own = mine;
			mine.setToolTip(name);
			mine.on('click', show);
			mine.setContextMenu(
				Menu.buildFromTemplate([
					{ label: `Show ${name}`, click: show },
					{ type: 'separator' },
					{
						label: 'Quit',
						click: () => {
							if (!okToQuit()) return;
							try {
								mine.destroy();
							} catch {}
							own = null;
							app.quit();
						}
					}
				])
			);
		} catch {
			own = null;
		}
	}
}

/* Other files add their own requests on this same channel (so the preload doesn't change):
 * extend("danger", async (value, sender) => answer) answers window.trayOpt({ __x: "danger", v: value }). */
export type { Extension };
const EXT: Record<string, Extension> = {};
export const extend = (key: string, fn: Extension): void => {
	EXT[key] = fn;
};
// the folder this copy of the app is installed in (its .exe / AppImage), for "This app's folder"; none while it isn't built
async function appDir(): Promise<string> {
	try {
		if (!app.isPackaged || (process.platform !== 'win32' && process.platform !== 'linux'))
			return '';
		const f =
			(await (process.platform === 'linux' ? self.appimage() : self.portable())) ||
			process.execPath;
		return f ? path.dirname(f) : '';
	} catch {
		return '';
	}
}
EXT.appdir = async (v) => {
	const d = await appDir();
	if (!d) return { dir: '' };
	if (v === 'open') {
		try {
			await shell.openPath(d);
		} catch {}
	}
	return { dir: d };
};
let wired = false;
let prepared: Promise<void> | null = null;
/**
 * Reads tray.json and window.json (once). start() waits for it before the window opens, so the window is put in its
 * place before it is first drawn and the X and the tray switches answer from what was saved from the start.
 */
export function prepare(): Promise<void> {
	return (prepared ||= Promise.all([load(), readPlacement()]).then(() => {}));
}
/* Keeps this app's icon next to the clock instead of hidden under the ^ after an update. Windows remembers each
   tray icon by the program's path; the portable .exe now always unpacks to the same folder (unpackDirName), and any
   entry Windows still made for this program is set to "shown" (HKCU\Control Panel\NotifyIconSettings, IsPromoted). */
function keepIconShown(): void {
	if (process.platform !== 'win32') return;
	const tail = `${path.basename(path.dirname(process.execPath))}\\${path.basename(
		process.execPath
	)}`.toLowerCase();
	const root = 'HKCU\\Control Panel\\NotifyIconSettings';
	execFile(
		sys32('reg.exe'),
		['query', root, '/s'],
		{ windowsHide: true, maxBuffer: 8 * 1024 * 1024 },
		(err, out) => {
			if (err || !out) return;
			const entries = new Map<string, { exe?: string; promoted?: number }>(); // each tray icon Windows remembers: its program and whether it is shown
			for (const { key, name, data } of parseRegQuery(out)) {
				const e = entries.get(key) || {};
				entries.set(key, e);
				if (name === 'ExecutablePath') e.exe = data.trim();
				if (name === 'IsPromoted') e.promoted = parseInt(data, 16);
			}
			for (const [key, { exe = '', promoted }] of entries)
				if (exe.toLowerCase().endsWith(tail) && promoted !== 1)
					execFile(
						sys32('reg.exe'),
						['add', key, '/v', 'IsPromoted', '/t', 'REG_DWORD', '/d', '1', '/f'],
						{ windowsHide: true },
						() => {}
					);
		}
	);
}

/* attach(window, { name, pageUrl, icon, tray: () => the app's own tray icon or null }). The X is the caller's (close()
 * and okToQuit()). */
export interface AttachOptions {
	/** the app's name in the tray and the questions (default: app.getName()) */
	name?: string;
	/** the page's URL (file://…/index.html, or its http address): the only sender the tray-opt channel answers */
	pageUrl: string;
	/** the app's icon file (.png), for a tray icon made here */
	icon: string;
	/** the app's own tray icon, when it makes one (without it, one is made here while a tray switch is on) */
	tray?: () => Tray | null;
	/**
	 * without `tray`: still make an icon here only as a last resort, at the moment the window is hidden (minimized or
	 * closed to the tray), not as soon as a tray switch is turned on
	 */
	lastResortIcon?: boolean;
	/** Start with Windows / at sign-in on this channel too: `start` in trayOpt's answer, `{ start }` to change it */
	startAtSignIn?: StartAtSignIn;
	/** what the app adds to the Danger zone (its own folder, what to undo first) */
	danger?: DangerOptions;
}
/** how the app reads and changes whether it starts at sign-in (platform/startup.ts) */
export interface StartAtSignIn {
	get: () => Promise<boolean>;
	set: (on: boolean) => Promise<void>;
}
export function attach(w: BrowserWindow, o: AttachOptions): void {
	placement(w);
	win = w;
	name = o.name || app.getName();
	pageUrl = o.pageUrl;
	icon = o.icon;
	appTray = o.tray || appTray;
	if (o.tray || o.lastResortIcon) appManaged = true;
	if (o.startAtSignIn) startOpt = o.startAtSignIn;
	if (!wired) {
		wired = true;
		void prepare(); // start() has normally done it already; then this is the same finished read
		wireDanger({ extend, appName }, o.danger); // Settings → Danger zone
		[8000, 60000].forEach((ms) =>
			setTimeout(() => {
				try {
					keepIconShown();
				} catch {}
			}, ms)
		); // once its icon exists
		ipcMain.handle('tray-opt', async (_e, v: unknown) => {
			if (!isTrustedSender(_e, pageUrl)) return null;
			await prepare(); // the saved switches are in before anything is answered or changed
			if (isRecord(v) && v.__x) {
				const key = asString(v.__x);
				const fn = EXT[key];
				return Object.hasOwn(EXT, key) && fn ? fn(v.v, _e.sender) : null;
			}
			if (isRecord(v)) {
				on = asBoolean(v.min, on);
				closeOn = asBoolean(v.close, closeOn);
				ask = asBoolean(v.ask, ask);
				if (startOpt && typeof v.start === 'boolean') await startOpt.set(v.start);
				void saveOptions();
				sync();
			}
			return startOpt
				? { min: on, close: closeOn, ask, start: await startOpt.get() }
				: { min: on, close: closeOn, ask };
		});
		app.on('before-quit', () => {
			asked = true;
			if (own) {
				try {
					own.destroy();
				} catch {}
				own = null;
			}
		});
	}
	sync();
	if (appManaged)
		[1500, 5000, 15000].forEach((ms) =>
			setTimeout(() => {
				try {
					sync();
				} catch {}
			}, ms)
		); // and remove ours if the app's own has appeared since
	w.on('minimize', () => {
		if (!on) return;
		sync(true);
		if (appTray() || own) w.hide();
	});
	w.on('session-end', () => {
		asked = true;
	}); // Windows is shutting down or signing out: never ask
}
export const appName = (): string => name || app.getName();
/**
 * Started at sign-in (--hidden) by an app without its own tray icon: out of the way at once, in the tray when a tray
 * switch is on (there is then an icon to bring it back), otherwise minimized.
 */
export function tuck(w: BrowserWindow): void {
	try {
		sync(true);
		if ((on || closeOn) && (appTray() || own)) w.hide();
		else w.minimize();
	} catch {}
}
export { okToQuit }; // the X and an app's own tray menu: ask before they quit (true: go on)
export const close = (): boolean => {
	if (closeOn) sync(true);
	return closeOn && !!(appTray() || own);
};
