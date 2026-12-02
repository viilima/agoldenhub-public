/* The Danger zone at the bottom of Settings (above Updates): "Reset the app", "Uninstall" and "Uninstall
 * and delete its settings", so an app can be removed without anything else installed.
 * Wired by tray.ts (the same window.trayOpt channel).
 * Each one is pressed 3 times on the page, then THIS file asks once more in a Windows/Linux pop-up, so nothing on the page
 * can do it by itself. What it can, the app removes itself; what only works once it has closed (its own .exe, its
 * settings folder in use) is done by one plain, visible command window after it quits (remove.ts). Uninstall deletes
 * only the app's own .exe (wherever it is) and its own install folder (%LOCALAPPDATA%\Programs\aGolden…), never any
 * other folder. Files you saved with the app (Documents\<app> or the folder you picked) are never deleted here. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { app, BrowserWindow, dialog } from 'electron';

import { fill as t, isDir, LNX } from '../base/index.js';
import { self } from '../platform/index.js'; // this app's own file, checked (never one inherited from the app that opened it)
import { homeDoneText, homePlan, homeUninstallText, savedFiles } from './danger-home.js';
import {
	afterQuit,
	afterQuitFiles,
	cleanupNow,
	cmdPathsOk,
	ownFolder,
	plain,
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

/** the title of the command window that finishes Reset / Uninstall after the app closes (remove.ts) */
const resetTitle = (name: string): string => t('Resetting {1}...', name);
const removeTitle = (name: string): string => t('Removing {1}...', name);
/**
 * Windows: the command window that opens after the app closes, said before anything happens, by the title it shows.
 * Linux has none (a hidden sh does it).
 */
function cmdNote(name: string, reset: boolean): string {
	if (LNX) return '';
	const note = reset
		? t(
				"A small black command window titled \"{2}\" will open for a few seconds after {1} closes; that's normal. It's Windows' own command prompt, started by {1}: it waits for {1} to close, deletes its settings folder ({1} can't delete it while using it), opens {1} again, and closes by itself.",
				name,
				plain(resetTitle(name))
			)
		: t(
				"A small black command window titled \"{2}\" will open for a few seconds after {1} closes; that's normal. It's Windows' own command prompt, started by {1}: it waits for {1} to close, deletes what {1} can't delete while running, says it's done, and closes by itself.",
				name,
				plain(removeTitle(name))
			);
	return `\n\n${note}`;
}

/** the question and its button for each danger-zone action */
interface DangerText {
	q: string;
	d: string;
	y: string;
}
async function texts(
	name: string,
	own: string,
	home: string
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
			)} ${t('{1} closes and opens again.', name)}${cmdNote(name, true)}`,
			y: t('Yes, reset it')
		},
		uninstall: {
			q: t('Uninstall {1}?', name),
			d:
				(home
					? homeUninstallText(name, home, own, gone)
					: `${
							W
								? t('{1} closes and is deleted from this PC:', name)
								: t('{1} closes and is deleted from this computer:', name)
						}\n${file}\n\n${gone} ${t('Its settings stay in case you install it again.')} ${t(
							'Files you saved with it (in its Files folder, or the folder you picked) stay.'
						)}`) + cmdNote(name, false),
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
			)}${cmdNote(name, false)}`,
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

/** what an app may add to the Danger zone (wire()) */
export interface DangerOptions {
	/**
	 * the app's own folder (~/aGolden/<app>), when it keeps everything there: Uninstall then empties that folder (its
	 * Files only when asked) instead of deleting the app's file and its settings (danger-home.ts)
	 */
	home?: () => string;
	/** undoes what the app changed outside its own folders (its start at sign-in) before Reset or Uninstall goes ahead */
	onGone?: () => Promise<void>;
	/**
	 * called (synchronously) just before the app exits after Reset or Uninstall: app.exit() skips 'will-quit', so what
	 * the app tidies there (a half-written file) is tidied here
	 */
	beforeExit?: () => void;
}
/**
 * the app's own folder, only when it really is one: a folder named aGolden… inside the shared aGolden folder, never
 * that shared folder itself (Uninstall empties it)
 */
async function homeDir(): Promise<string> {
	const d = opts.home?.() ?? '';
	const name = path.basename(d);
	const ownName = /^agolden./i.test(name);
	const inShared = /^agolden$/i.test(path.basename(path.dirname(d)));
	return d && ownName && inShared && (await isDir(d)) ? d : '';
}
const isTextKey = (v: unknown): v is 'reset' | 'uninstall' | 'uninstallAll' =>
	v === 'reset' || v === 'uninstall' || v === 'uninstallAll';
async function handle(v: unknown): Promise<DangerAnswer> {
	let name = app.getName();
	try {
		name = trayApi.appName() || name;
	} catch {}
	const file = await exe();
	const home = await homeDir();
	if (v === 'info')
		return {
			ok: true,
			// with its own folder there is one Uninstall: it always takes the app's folder
			can: { reset: true, uninstall: !!file, uninstallAll: !!file && !home },
			exe: file,
			data: await dataDirs()
		};
	if (!isTextKey(v)) return { ok: false };
	const action = home && v === 'uninstallAll' ? 'uninstall' : v;
	const T = (await texts(name, file, home))[action];
	if (action !== 'reset' && !file)
		return {
			ok: false,
			note: t("This copy wasn't started from an installed file, so there's nothing to uninstall.")
		};
	// checked before asking: what can't be written into the command window is refused, never half done
	const everything = home ? homePlan(home, file, [], true) : null;
	if (
		!cmdPathsOk([
			file,
			process.execPath,
			ownFolder(file),
			softFolder(file),
			...(await dataDirs()),
			home,
			...(everything ? [...everything.files, ...everything.dirs] : [])
		])
	)
		return {
			ok: false,
			note: t(
				"This can't be done from a folder whose name has a % in it. Move {1} or remove it by hand.",
				name
			)
		};
	const w = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
	const kept = home && action === 'uninstall' ? savedFiles(home) : null;
	const ask: Electron.MessageBoxOptions = {
		type: 'warning',
		title: T.q,
		message: T.q,
		detail: T.d,
		buttons: [T.y, t('No')],
		defaultId: 1,
		cancelId: 1,
		noLink: true,
		...(kept?.n
			? {
					checkboxLabel: t(
						'Also delete my saved files ({1} files, {2})',
						String(kept.n),
						kept.size
					),
					checkboxChecked: false
				}
			: {})
	};
	const r = await (w ? dialog.showMessageBox(w, ask) : dialog.showMessageBox(ask));
	if (r.response !== 0) return { ok: false, cancelled: true };
	try {
		await opts.onGone?.();
	} catch {}
	if (action === 'reset') {
		afterQuit(resetTitle(name), '', await dataDirs(), file || process.execPath, '');
	} else if (home) {
		// everything in the app's folder except its Files (unless the box was ticked); the folder itself only if it ends up empty
		const alsoFiles = r.checkboxChecked,
			plan = homePlan(home, file, await dataDirs(), alsoFiles);
		await cleanupNow(file, !plan.inHome);
		afterQuitFiles(
			removeTitle(name),
			plan.files,
			plan.dirs,
			home,
			homeDoneText(name, home, file, !alsoFiles && savedFiles(home).n > 0)
		);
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
			removeTitle(name),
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
		try {
			opts.beforeExit?.();
		} catch {}
		app.exit(0);
	}, 150); // straight out: no "close to the tray", no "ask before quitting"
	return { ok: true };
}

let wired = false;
let trayApi: { appName: () => string } = { appName: () => '' }; // what tray.ts hands over in wire() (tray.ts imports this file, so it can't be imported here)
let opts: DangerOptions = {};
export const wire = (
	tray: {
		appName: () => string;
		extend: (key: string, fn: Extension) => void;
	},
	options: DangerOptions = {}
): void => {
	if (wired) return;
	wired = true;
	trayApi = tray;
	opts = options;
	tray.extend('danger', (v) => handle(v));
};
