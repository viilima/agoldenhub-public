/* The window and the tray icon of an aGolden app: "Minimize to the system tray", "Close to the system tray" and "Ask
 * before quitting", all off until you turn them on (the switches are the page's, aGoldenHub's
 * apps/app-store/svelte-app/src/lib/components/TrayRows.svelte, which talks to this file through window.trayOpt, preload.cjs).
 * On: the minimize button / the X hides the window next to the clock instead of the taskbar / instead of quitting.
 * Ask before quitting: the X (when it doesn't close to the tray) and Quit (from the tray icon) ask "Quit <app>?" first.
 * The choice is kept in tray.json beside the app's other data. An app that makes its own tray icon (aGoldenHub's tray-menu.ts)
 * passes it in, so one is only made here as a last resort, when the window is about to be hidden with no icon to bring it
 * back. */
import path from 'node:path';
import { execFile } from 'node:child_process';
import { trayIcon } from './tray-icon.js';
import { app, dialog, ipcMain, Menu, screen, shell, Tray } from 'electron';
import type { BrowserWindow } from 'electron';
import {
	asBoolean,
	asString,
	isRecord,
	isTrustedSender,
	readJson,
	serial,
	sys32,
	writeFileAtomic,
	writeFileAtomicSync
} from '../base/index.js';
import { parseRegQuery, self } from '../platform/index.js';
import { wire as wireDanger, type Extension } from './danger.js';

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
	appTray: () => Tray | null = () => null;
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
/* "Quit <app>?" when Ask before quitting is on: true to go on. Asked once per quit (the rest of the quit doesn't ask again). */
function okToQuit(): boolean {
	if (!ask || asked) return true;
	const parent = win && !win.isDestroyed() && win.isVisible() ? win : undefined;
	const options: Electron.MessageBoxSyncOptions = {
		type: 'question',
		title: name,
		message: `Quit ${name}?`,
		detail: 'Settings → Ask before quitting turns this question off.',
		buttons: ['Quit', 'Cancel'],
		defaultId: 0,
		cancelId: 1,
		noLink: true
	};
	// the synchronous pop-up on purpose: the window's 'close' handler must know the answer before it returns
	const r = parent
		? dialog.showMessageBoxSync(parent, options)
		: dialog.showMessageBoxSync(options);
	if (r !== 0) return false;
	asked = true;
	return true;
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
	if (want && !theirs && !own && lastResort) {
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
/* Where the window was: reopening the app puts it back on the same monitor, at the same place and size (and maximized
   if it was). If that monitor isn't connected any more, the window opens where it normally would. Kept in window.json. */
const placed = new WeakSet();
const placeFile = (): string => path.join(app.getPath('userData'), 'window.json');
/** window.json as it was read or last written: read before the window opens (prepare()) */
let savedPlace: unknown = null;
let prepared: Promise<void> | null = null;
/**
 * Reads tray.json and window.json (once). start() waits for it before the window opens, so the window is put in its
 * place before it is first drawn and the X and the tray switches answer from what was saved from the start.
 */
export function prepare(): Promise<void> {
	return (prepared ||= Promise.all([load(), readJson(placeFile()).catch(() => null)]).then(
		([, place]) => {
			savedPlace = place;
		}
	));
}
function placement(w: BrowserWindow): void {
	if (placed.has(w)) return;
	placed.add(w);
	const file = placeFile();
	place(w, savedPlace);
	let t: ReturnType<typeof setTimeout> | undefined;
	// the window's place as it is now, null while it shouldn't be kept (gone, minimized, full screen)
	const now = () => {
		if (w.isDestroyed() || w.isMinimized() || w.isFullScreen()) return null;
		const max = w.isMaximized(),
			b = max ? w.getNormalBounds() : w.getBounds(),
			d = screen.getDisplayMatching(max ? w.getBounds() : b);
		return { b, max, display: String(d.id), db: d.bounds };
	};
	let closed = false;
	const write = serial(async () => {
		const at = closed ? null : now();
		if (!at) return;
		savedPlace = at;
		await writeFileAtomic(file, JSON.stringify(at));
	});
	const later = () => {
		clearTimeout(t);
		t = setTimeout(() => {
			void write();
		}, 500);
	};
	w.on('move', later);
	w.on('resize', later);
	w.on('maximize', later);
	w.on('unmaximize', later);
	w.on('close', () => {
		clearTimeout(t);
		closed = true;
		// synchronous on purpose: closing the window can be the last thing before the app quits, and an async write
		// still on its way then would be lost. Both writes replace the file whole (each its own temporary file), so
		// one still on its way can't leave it half-written
		try {
			const at = now();
			if (!at) return;
			savedPlace = at;
			writeFileAtomicSync(file, JSON.stringify(at));
		} catch {}
	});
}
/** puts the window back where window.json says it was, if that monitor is still there */
function place(w: BrowserWindow, saved: unknown): void {
	try {
		if (w.isDestroyed()) return;
		const b = isRecord(saved) && isRecord(saved.b) ? saved.b : null;
		if (isRecord(saved) && b) {
			const ds = screen.getAllDisplays(),
				db = isRecord(saved.db) ? saved.db : {};
			const d =
				ds.find(
					(x) =>
						String(x.id) === String(saved.display) &&
						(!db.width || (x.bounds.width === db.width && x.bounds.height === db.height))
				) ||
				ds.find(
					(x) =>
						x.bounds.x === db.x &&
						x.bounds.y === db.y &&
						x.bounds.width === db.width &&
						x.bounds.height === db.height
				);
			if (d) {
				const wa = d.workArea,
					[mw, mh] = w.getMinimumSize();
				if (
					typeof b.x !== 'number' ||
					typeof b.y !== 'number' ||
					typeof b.width !== 'number' ||
					typeof b.height !== 'number'
				)
					throw new Error('window.json: bad bounds'); // caught below: the window opens where it normally would
				const width = Math.max(mw || 0, Math.min(b.width, wa.width)),
					height = Math.max(mh || 0, Math.min(b.height, wa.height));
				const x = Math.max(wa.x, Math.min(b.x, wa.x + wa.width - width)),
					y = Math.max(wa.y, Math.min(b.y, wa.y + wa.height - height));
				w.setBounds({ x, y, width, height });
				if (saved.max) {
					if (w.isVisible()) w.maximize();
					else
						w.once('show', () => {
							try {
								w.maximize();
							} catch {}
						});
				}
			}
		}
	} catch {}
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
	/** the page's URL (file://…/index.html): the only sender the tray-opt channel answers */
	pageUrl: string;
	/** the app's icon file (.png), for a tray icon made here */
	icon: string;
	/** the app's own tray icon, when it makes one */
	tray?: () => Tray | null;
}
export function attach(w: BrowserWindow, o: AttachOptions): void {
	placement(w);
	win = w;
	name = o.name || app.getName();
	pageUrl = o.pageUrl;
	icon = o.icon;
	appTray = o.tray || appTray;
	if (!wired) {
		wired = true;
		void prepare(); // start() has normally done it already; then this is the same finished read
		wireDanger({ extend, appName }); // Settings → Danger zone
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
				void saveOptions();
				sync();
			}
			return { min: on, close: closeOn, ask };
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
	[1500, 5000, 15000].forEach((ms) =>
		setTimeout(() => {
			try {
				sync();
			} catch {}
		}, ms)
	); // and remove ours if the hub's own has appeared since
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
export { okToQuit }; // the X and an app's own tray menu: ask before they quit (true: go on)
export const close = (): boolean => {
	if (closeOn) sync(true);
	return closeOn && !!(appTray() || own);
};
