/* What the page can ask for: HUBW.call(name, args) over the 'hub' channel (the kit's preload). Every call goes through
 * the kit's router (own names only, a thrown error becomes { error }), only from the page itself, and reads its
 * arguments only through the argument guards. The calls and their answers: apps/golden-noise/svelte-app/docs/host-bridge.md. */
import path from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import {
	argStr,
	createRouter,
	isRecord,
	isTrustedSender,
	LNX,
	state,
	type CallTable
} from '../base/index.js';
import { askClaude, claudeKey, pageUrl, save, tellPage } from '../core/index.js';
import { updateCheck, updateInstall } from './update.js';

/** the most rounds one saveFlush may write (a 12-hour file is a few thousand) */
export const MAX_TIMES = 1_000_000;

/** where the save dialog opens, and the file type it offers, from the name the page suggests */
function suggested(name: string): { defaultPath: string; ext: string } {
	const base = path.basename(name.replace(/\\/g, '/')) || 'noise.mp3';
	const ext = path.extname(base).slice(1) || 'mp3';
	let music = '';
	try {
		music = app.getPath('music');
	} catch {}
	return { defaultPath: music ? path.join(music, base) : base, ext };
}

async function saveBegin(name: string): Promise<unknown> {
	const { defaultPath, ext } = suggested(name);
	let picked: Electron.SaveDialogReturnValue;
	try {
		const options: Electron.SaveDialogOptions = {
			title: 'Save the sound file (pick your USB key to put it straight on it)',
			defaultPath,
			filters: [{ name: `${ext.toUpperCase()} audio`, extensions: [ext] }]
		};
		const w = state.win && !state.win.isDestroyed() ? state.win : BrowserWindow.getFocusedWindow();
		picked = await (w ? dialog.showSaveDialog(w, options) : dialog.showSaveDialog(options));
	} catch {
		return { error: 'picker' };
	}
	if (picked.canceled || !picked.filePath) return { cancelled: true };
	return save.begin(picked.filePath);
}

/** quits a moment after an update has put itself in place */
function quitSoon(): void {
	state.quitting = true;
	setTimeout(() => {
		app.quit();
	}, 300);
}

export const calls: CallTable = {
	info: () => ({ version: app.getVersion(), platform: LNX ? 'linux' : 'windows', canShow: true }),
	saveBegin: (a) => saveBegin(argStr(a, 'name')),
	saveAppend: (a) => (a.bytes instanceof Uint8Array ? save.append(a.bytes) : { error: 'write' }),
	saveFlush: (a) => {
		const times = a.times;
		if (typeof times !== 'number' || !Number.isInteger(times) || times < 1 || times > MAX_TIMES)
			return { error: 'write' };
		return save.flush(times, (pct) => {
			void tellPage('saveProgress', pct);
		});
	},
	saveEnd: () => save.end(),
	saveCancel: () => save.cancel(),
	saveShow: () => {
		const f = save.lastSaved();
		if (f) shell.showItemInFolder(f);
		return {};
	},
	// Settings → Claude: `{ key }` keeps it encrypted ('' removes it), `{}` only asks whether there is one. The key
	// itself never goes back to the page.
	claudeKey: async (a) => {
		try {
			return await claudeKey(typeof a.key === 'string' ? a.key : undefined);
		} catch {
			return { error: 'write' };
		}
	},
	// one Messages API request, sent from here with the kept key: `{ status, answer }` for the page to read
	claude: (a) => (isRecord(a.request) ? askClaude(a.request) : { error: 'not-allowed' }),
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
