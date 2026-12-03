// Starting the app: everything with a side effect (listeners, the single-instance claim, the first window) is here,
// and runs when the app's main.ts (apps/app-store/windows, apps/app-store/linux-appimage) calls start(). Importing any other file does nothing by itself.
import path from 'node:path';
import { app, dialog, Notification } from 'electron';
import {
	asString,
	errorMessage,
	ICON,
	LNX,
	prop,
	readJson,
	START_HIDDEN,
	state
} from '../base/index.js';
import { claim, stop as stopHelper } from '../platform/index.js';
import { registerCalls, applyMenu, applyStartup, settled } from '../actions/index.js';
import {
	CHECK_EVERY,
	D,
	fetchLatest,
	findSelf,
	forgetUsage,
	helperStart,
	loadCatalog,
	loadData,
	logged,
	pruneUse,
	refreshPage,
	save,
	saved,
	saveUsage,
	status,
	stopTracking,
	trackUse,
	ulog
} from '../core/index.js';
import { createWindow, showWindow } from './window.js';
import { createTray } from './tray-menu.js';
import { prepare as prepareTray, trayWritten } from './tray.js';
import { tidyVersion } from '@agoldenhub/types';

// no spelling dictionary downloaded from Google when the app opens
function noSpellcheck(): void {
	app.on('session-created', (s) => {
		try {
			s.setSpellCheckerEnabled(false);
			s.setSpellCheckerLanguages([]);
		} catch {}
	});
}

// Ctrl + / Ctrl - / Ctrl 0 change the text size (each aGolden page handles it), instead of Electron's own zoom
function textSizeKeys(): void {
	app.on('web-contents-created', (_e, wc) => {
		wc.on('before-input-event', (e, i) => {
			if (
				i.type === 'keyDown' &&
				(i.control || i.meta) &&
				!i.alt &&
				['+', '=', '-', '_', '0'].includes(i.key)
			) {
				e.preventDefault();
				wc.executeJavaScript(`window.agTextSize && agTextSize.key(${JSON.stringify(i.key)})`).catch(
					() => {}
				);
			}
		});
	});
}

async function loadToken(): Promise<void> {
	try {
		// written by the GitHub build into the desktop app's own folder (apps/app-store/windows, apps/app-store/linux-appimage): { token }
		const j = await readJson(path.join(app.getAppPath(), 'update-config.json'));
		state.token = asString(prop(j, 'token'));
	} catch {}
}

/** The regular check (when 'Tell me about updates' is on): a notification for each app with a newer version. */
async function backgroundCheck(): Promise<void> {
	if (!D.notify) return;
	await fetchLatest();
	const s = await status(false);
	const fresh = s.apps.filter((x) => x.updatable && D.notified[x.key] !== x.latest);
	if (!fresh.length) return;
	for (const x of fresh) D.notified[x.key] = x.latest;
	void save();
	const n = new Notification({
		title:
			fresh.length === 1
				? `${fresh[0]?.name ?? ''} has an update`
				: `${fresh.length} apps have updates`,
		body: `${fresh.map((x) => `${x.name} ${tidyVersion(x.latest)}`).join(', ')}. Click to open aGoldenHub.`,
		icon: ICON
	});
	n.on('click', showWindow);
	n.show();
	void refreshPage();
}

/** Once Electron is ready: the first window, the tray icon and the regular checks. */
async function onReady(): Promise<void> {
	ulog(`aGoldenHub ${app.getVersion()} starts${START_HIDDEN ? ' (hidden)' : ''}`);
	helperStart(); // warm by the time the window asks what's running
	// what the window needs from the disk, all read at once before it opens: the page's first call gets the real answers
	await Promise.all([loadCatalog(), loadData(), findSelf(), loadToken(), prepareTray()]);
	pruneUse(); // use older than 60 days isn't counted any more: it goes with the next save
	// only when "Sort my apps by how much I use them" is on; off: what an earlier version noted is forgotten
	setTimeout(() => {
		if (D.useTrack) trackUse();
		else forgetUsage();
	}, 5000);
	if (LNX) {
		// entries follow the AppImage if it was moved
		void (async () => {
			await applyMenu();
			if (D.startup) await applyStartup();
		})().catch((e: unknown) => {
			ulog(`app menu: ${errorMessage(e)}`);
		});
	}
	createWindow();
	createTray();
	const check = (): void => {
		backgroundCheck().catch((e: unknown) => {
			ulog(`background check: ${errorMessage(e)}`);
		});
	};
	setTimeout(check, 8000);
	setInterval(check, CHECK_EVERY);
}

/** app 'before-quit': stop the watchers and keep what use tracking noted since the last save. The first time, the quit
 * is held back until the settings, tray.json and log writes still on their way are done, then asked for again. */
let flushed = false;
function quit(e: Electron.Event): void {
	state.quitting = true;
	if (flushed) return;
	e.preventDefault();
	ulog('aGoldenHub quits');
	try {
		stopTracking();
		stopHelper();
	} catch {}
	// an install still running finishes first (at most a minute), so it never leaves a half-replaced app
	void settled()
		.then(() => Promise.all([saveUsage().then(saved), logged(), trayWritten()]))
		.finally(() => {
			flushed = true;
			app.quit();
		});
}

/** The catalog couldn't be read: the app can't do anything, so it says why and ends. */
function cannotStart(e: unknown): void {
	dialog.showErrorBox('aGoldenHub', `aGoldenHub couldn't start: ${errorMessage(e)}`);
	app.exit(1);
}

/** @returns false: another copy is open (it was asked what to do) and this one ends */
export function start(): boolean {
	noSpellcheck();
	textSizeKeys();
	// one copy at a time: a second one offers to show or force-close the open one
	if (!claim(app, 'aGoldenHub')) return false;
	app.setAppUserModelId('ca.sirgoldentaco.agoldenhub.public');
	registerCalls();
	app.on('second-instance', showWindow);
	app.whenReady().then(onReady).catch(cannotStart);
	app.on('window-all-closed', () => {
		app.quit();
	});
	app.on('before-quit', quit);
	return true;
}
