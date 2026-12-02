/* What the page can ask for: HUBW.call(name, args) over the 'hub' channel (the kit's preload). Every call goes through
 * the kit's router (own names only, a thrown error becomes { error }), only from the page itself, and reads its
 * arguments only through the argument guards. The calls and their answers: apps/golden-specs/svelte-app/docs/host-bridge.md. */
import fs from 'node:fs/promises';
import { app, ipcMain, shell } from 'electron';
import type { WireReport } from '@agoldenhub/golden-specs-svelte-app/contract';
import {
	argStr,
	createRouter,
	isTrustedSender,
	LNX,
	state,
	type CallTable
} from '../base/index.js';
import {
	collect,
	allowedType,
	fileInside,
	headersOf,
	MAX_BYTES,
	pageUrl,
	post,
	saveDir,
	saveInto,
	vaultGet,
	vaultSet
} from '../core/index.js';
import { folderNow, pickFolder, resetFolder } from './folder.js';
import { updateCheck, updateInstall } from './update.js';

/** the scan on its way: a second `scan` meanwhile shares it instead of reading the hardware twice at once */
let scanning: Promise<WireReport> | null = null;
function scan(): Promise<WireReport> {
	scanning ??= collect().finally(() => {
		scanning = null;
	});
	return scanning;
}

/** saveFile: the bytes (base64) into the save folder, never over a file already there */
async function saveFile(name: string, b64: string): Promise<unknown> {
	// base64 is 4 characters for 3 bytes
	if (!allowedType(name)) return { error: 'not-allowed' };
	if (b64.length > (MAX_BYTES / 3) * 4 + 4) return { error: 'write' };
	try {
		return await saveInto(saveDir.dir(), name, Buffer.from(b64, 'base64'));
	} catch {
		return { error: 'write' };
	}
}

/** openFile / showFile: only a file in the save folder, and opening only a kind the page saves */
async function onSaved(
	file: string,
	act: (f: string) => Promise<unknown>,
	anyType = false
): Promise<unknown> {
	if (!anyType && !allowedType(file)) return { error: 'not-allowed' };
	if (!(await fileInside(file, saveDir.dir()))) return { error: 'not-allowed' };
	await act(file);
	return {};
}

/** quits a moment after an update has put itself in place */
function quitSoon(): void {
	state.quitting = true;
	setTimeout(() => {
		app.quit();
	}, 300);
}

export const calls: CallTable = {
	info: () => ({
		version: app.getVersion(),
		platform: LNX ? 'linux' : 'windows',
		canShow: true,
		canShare: false
	}),
	scan: () => scan(),
	saveFile: (a) => saveFile(argStr(a, 'name'), argStr(a, 'b64')),
	openFile: (a) =>
		onSaved(argStr(a, 'path'), async (f) => {
			const failed = await shell.openPath(f);
			if (failed) throw new Error('open');
		}),
	showFile: (a) =>
		onSaved(
			argStr(a, 'path'),
			(f) => {
				shell.showItemInFolder(f);
				return Promise.resolve();
			},
			true
		),
	openFolder: async () => {
		const dir = saveDir.dir();
		try {
			await fs.mkdir(dir, { recursive: true });
		} catch {
			return { error: 'write' };
		}
		await shell.openPath(dir);
		return {};
	},
	saveDirGet: () => folderNow(),
	saveDirPick: () => pickFolder(),
	saveDirReset: () => resetFolder(),
	httpPost: (a) => post(argStr(a, 'url'), headersOf(a['headers']), argStr(a, 'body')),
	vaultGet: async (a) => {
		const key = argStr(a, 'key');
		return { value: key ? await vaultGet(key) : '' };
	},
	vaultSet: async (a) => {
		const key = argStr(a, 'key');
		if (!key) return { error: 'write' };
		try {
			return { safe: await vaultSet(key, argStr(a, 'value')) };
		} catch {
			return { error: 'write' };
		}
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
