/* What the page can ask for: HUBW.call(name, args) over the 'hub' channel (the kit's preload). Every call goes through
 * the kit's router (own names only, a thrown error becomes { error }), only from the page itself, and reads its
 * arguments only through the argument guards or a type check. The calls and their answers:
 * apps/golden-finder/svelte-app/docs/host-bridge.md; where each is handled: docs/architecture.md. */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { app, ipcMain, shell } from 'electron';
import {
	argBool,
	argStr,
	createRouter,
	isTrustedSender,
	LNX,
	state,
	type CallArgs,
	type CallTable
} from '../base/index.js';
import { filesDir } from '../platform/index.js';
import {
	copyText,
	DEFAULT_WAIT,
	engineClose,
	engineSearch,
	engineShow,
	grab,
	insideDir,
	MAX_WAIT,
	pageUrl,
	publicUrl,
	readClip,
	saveData,
	saveUrl
} from '../core/index.js';
import { updateCheck, updateInstall } from './update.js';

/** a number argument, undefined when it is missing or isn't a finite number */
const argNum = (a: CallArgs, name: string): number | undefined => {
	const v = a[name];
	return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
};

/** engineSearch's `wait`: a positive number of ms, at most MAX_WAIT */
const waitOf = (a: CallArgs): number => {
	const v = argNum(a, 'wait');
	return v !== undefined && v > 0 ? Math.min(v, MAX_WAIT) : DEFAULT_WAIT;
};

/** quits a moment after an update has put itself in place */
function quitSoon(): void {
	state.quitting = true;
	setTimeout(() => {
		app.quit();
	}, 300);
}

export const calls: CallTable = {
	info: () => ({ version: app.getVersion(), platform: LNX ? 'linux' : 'windows', canShow: true }),
	grab: (a) =>
		grab(argStr(a, 'url'), {
			max: argNum(a, 'max'),
			timeout: argNum(a, 'timeout'),
			referer: argStr(a, 'referer'),
			accept: argStr(a, 'accept'),
			cut: argBool(a, 'cut')
		}),
	engineSearch: (a) => engineSearch(argStr(a, 'engine'), argStr(a, 'url'), a['post'], waitOf(a)),
	engineShow: (a) => engineShow(argStr(a, 'engine')),
	engineClose: (a) => engineClose(argStr(a, 'engine')),
	openUrl: async (a) => {
		const url = argStr(a, 'url');
		if (!publicUrl(url)) return { error: 'bad-url' };
		await shell.openExternal(url);
		return {};
	},
	clip: () => readClip(),
	copyText: (a) => copyText(argStr(a, 'text')),
	saveUrl: (a) => saveUrl(argStr(a, 'url'), argStr(a, 'name'), argStr(a, 'referer')),
	saveData: (a) => {
		const bytes = a['bytes'];
		return bytes instanceof Uint8Array ? saveData(bytes, argStr(a, 'name')) : { error: 'write' };
	},
	showPath: (a) => {
		const p = argStr(a, 'path');
		if (!insideDir(filesDir(), p)) return { error: 'bad-path' };
		shell.showItemInFolder(path.resolve(p));
		return {};
	},
	openFolder: async () => {
		const dir = filesDir();
		await mkdir(dir, { recursive: true });
		await shell.openPath(dir);
		return {};
	},
	updateCheck: () => updateCheck(app.getVersion()),
	updateInstall: () => updateInstall(quitSoon)
};

/** the 'hub' channel: only the page itself is answered */
export function registerCalls(): void {
	const route = createRouter(calls);
	ipcMain.handle('hub', (e, name: unknown, args: unknown) =>
		isTrustedSender(e, pageUrl()) ? route(name, args) : null
	);
}
