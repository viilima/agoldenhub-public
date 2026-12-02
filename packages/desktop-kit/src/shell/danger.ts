/* The Danger zone at the bottom of Settings (above Updates): "Reset the app", "Uninstall" and "Uninstall
 * and delete its settings", so an app can be removed without anything else installed.
 * Wired by tray.ts (the same window.trayOpt channel).
 * Each one is pressed 3 times on the page, then THIS file asks once more in a Windows/Linux pop-up, so nothing on the page
 * can do it by itself. What it can, the app removes itself; what only works once it has closed (its own .exe, its
 * settings folder in use) is done by one plain, visible command window after it quits (remove.ts). Uninstall deletes
 * only the app's own .exe (wherever it is) and its own install folder (%LOCALAPPDATA%\Programs\aGolden…), never any
 * other folder. Files you saved with the app (Documents\<app> or the folder you picked) are never deleted here. */
import fs from 'node:fs/promises';
import { app, BrowserWindow, dialog } from 'electron';

import { fill as t, isDir, LNX } from '../base/index.js';
import { self } from '../platform/index.js'; // this app's own file, checked (never one inherited from the app that opened it)
import {
	afterQuit,
	cleanupNow,
	cmdPathsOk,
	ownFolder,
	softFolder,
	unzipped,
	type Unzipped
} from './remove.js';

/** what a trayOpt({ __x: key, v }) extension answers (shell/tray.ts) */
export type Extension = (value: unknown, sender: Electron.WebContents) => unknown;
const exe = async (): Promise<string> =>
	LNX ? self.appimage() : (await self.portable()) || (app.isPackaged ? process.execPath : '');
const dataDirs = async (): Promise<string[]> => {
	const d = app.getPath('userData');
	return (await isDir(d)) ? [d] : [];
};

/** the question and its button for each danger-zone action */
interface DangerText {
	q: string;
	d: string;
	y: string;
}
async function texts(
	name: string,
	own: string
): Promise<Record<'reset' | 'uninstall' | 'uninstallAll', DangerText>> {
	const W = !LNX,
		data = (await dataDirs()).join('\n'),
		z = await unzipped(own),
		file = own + zText(z);
	const gone = W
		? t("It's also taken out of the Start menu and out of starting with Windows.")
		: t("It's also taken out of the app menu and out of starting when you sign in.");
	return {
		reset: {
			q: t('Reset {1}?', name),
			d: `${t(
				'Every setting goes back to how it was on the first start, and what it keeps in its settings folder (sign-ins, lists, history) is deleted:'
			)}\n${data}\n\n${t(
				'Files you saved with it (in its Files folder, or the folder you picked) stay.'
			)} ${t('{1} closes and opens again.', name)}`,
			y: t('Yes, reset it')
		},
		uninstall: {
			q: t('Uninstall {1}?', name),
			d: `${
				W
					? t('{1} closes and is deleted from this PC:', name)
					: t('{1} closes and is deleted from this computer:', name)
			}\n${file}\n\n${gone} ${t('Its settings stay in case you install it again.')} ${t(
				'Files you saved with it (in its Files folder, or the folder you picked) stay.'
			)}`,
			y: t('Yes, uninstall it')
		},
		uninstallAll: {
			q: t('Uninstall {1} and delete its settings?', name),
			d: `${
				W
					? t('{1} closes and is deleted from this PC:', name)
					: t('{1} closes and is deleted from this computer:', name)
			}\n${file}\n\n${t('Its settings folder is deleted too:')}\n${data}\n\n${gone} ${t(
				'Files you saved with it (in its Files folder, or the folder you picked) stay.'
			)}`,
			y: t('Yes, uninstall and delete')
		}
	};
}

function zText(z: Unzipped | null): string {
	if (!z) return '';
	if (z.noList)
		return `\n\n${t(
			'This copy has no list of the files it came with, so only its .exe is deleted; the rest of its folder stays:'
		)}\n${z.dir}`;
	let s = `\n\n${t('{1} files the app came with, in:', `${z.files.length + 2}`)}\n${z.dir}\n${t(
		'Only files exactly as they were when it was built (same name, size and SHA-256) are deleted. Folders are removed only if nothing else is left in them.'
	)}`;
	if (z.kept.length)
		s += `\n\n${t('These stay (changed since it was built):')}\n${z.kept
			.slice(0, 8)
			.join('\n')}${z.kept.length > 8 ? `\n… +${z.kept.length - 8}` : ''}`;
	return s;
}

/** what the page gets back from the danger zone */
type DangerAnswer =
	| {
			ok: true;
			can?: { reset: boolean; uninstall: boolean; uninstallAll: boolean };
			exe?: string;
			data?: string[];
	  }
	| { ok: false; cancelled?: true; note?: string };
const isTextKey = (v: unknown): v is 'reset' | 'uninstall' | 'uninstallAll' =>
	v === 'reset' || v === 'uninstall' || v === 'uninstallAll';
async function handle(v: unknown): Promise<DangerAnswer> {
	let name = app.getName();
	try {
		name = trayApi.appName() || name;
	} catch {}
	const file = await exe();
	if (v === 'info')
		return {
			ok: true,
			can: { reset: true, uninstall: !!file, uninstallAll: !!file },
			exe: file,
			data: await dataDirs()
		};
	if (!isTextKey(v)) return { ok: false };
	const T = (await texts(name, file))[v];
	if ((v === 'uninstall' || v === 'uninstallAll') && !file)
		return {
			ok: false,
			note: t("This copy wasn't started from an installed file, so there's nothing to uninstall.")
		};
	// checked before asking: what can't be written into the command window is refused, never half done
	if (
		!cmdPathsOk([file, process.execPath, ownFolder(file), softFolder(file), ...(await dataDirs())])
	)
		return {
			ok: false,
			note: t(
				"This can't be done from a folder whose name has a % in it. Move {1} or remove it by hand.",
				name
			)
		};
	const w = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
	const ask: Electron.MessageBoxOptions = {
		type: 'warning',
		title: T.q,
		message: T.q,
		detail: T.d,
		buttons: [T.y, t('No')],
		defaultId: 1,
		cancelId: 1,
		noLink: true
	};
	const r = await (w ? dialog.showMessageBox(w, ask) : dialog.showMessageBox(ask));
	if (r.response !== 0) return { ok: false, cancelled: true };
	if (v === 'reset') {
		afterQuit(t('Resetting {1}...', name), '', await dataDirs(), file || process.execPath, '');
	} else {
		const own = ownFolder(file),
			z = await unzipped(file);
		if (z && !z.noList) {
			// what isn't in use goes now; the rest after it closes
			const left = await Promise.all(
				z.files.map((f) =>
					fs.unlink(f).then(
						() => false,
						() => true
					)
				)
			);
			z.files = z.files.filter((_f, i) => left[i]);
		}
		await cleanupNow(file);
		afterQuit(
			t('Removing {1}...', name),
			LNX ? '' : file,
			(own ? [own] : []).concat(v === 'uninstallAll' ? await dataDirs() : []),
			'',
			v === 'uninstallAll'
				? t('{1} is uninstalled, with its settings.', name)
				: t('{1} is uninstalled. Its settings are kept in case you install it again.', name),
			z,
			own ? '' : softFolder(file)
		);
	}
	setTimeout(() => {
		app.exit(0);
	}, 150); // straight out: no "close to the tray", no "ask before quitting"
	return { ok: true };
}

let wired = false;
let trayApi: { appName: () => string } = { appName: () => '' }; // what tray.ts hands over in wire() (tray.ts imports this file, so it can't be imported here)
export const wire = (tray: {
	appName: () => string;
	extend: (key: string, fn: Extension) => void;
}): void => {
	if (wired) return;
	wired = true;
	trayApi = tray;
	tray.extend('danger', (v) => handle(v));
};
