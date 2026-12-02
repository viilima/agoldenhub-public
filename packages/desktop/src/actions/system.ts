import fs from 'node:fs/promises';
import path from 'node:path';
import { app, shell } from 'electron';
import { linux } from '../platform/index.js';
import { D, installable, defaultPath, findApp, findExe, selfExe } from '../core/index.js';
import { APP_ICONS, LNX, type App } from '../base/index.js';
/** the app's icon (page/apps/<key>.png), null when it has none */
async function iconPng(key: string): Promise<Buffer | null> {
	try {
		return await fs.readFile(path.join(APP_ICONS, `${key}.png`));
	} catch {
		return null;
	}
}
/** Linux: every app's app-menu entry follows "Add apps to the app menu" (each app's entry is its own file: all at once) */
async function applyMenu(): Promise<void> {
	if (!LNX) return;
	const one = async (a: App, found: string, fallback: string): Promise<void> => {
		if (D.menu && found) await linux.menuAdd(a, found, await iconPng(a.key));
		else await linux.menuRemove(found || fallback);
	};
	await Promise.all(
		installable()
			.filter((a) => a.key !== 'hub')
			.map(async (a) => one(a, await findExe(a), await defaultPath(a)))
	);
	const hub = findApp('hub');
	if (hub && selfExe) await one(hub, selfExe, selfExe);
}
/** Windows: where the app's Start menu shortcut is (and goes) */
export const shortcutPath = (a: App): string =>
	path.join(
		app.getPath('appData'),
		'Microsoft',
		'Windows',
		'Start Menu',
		'Programs',
		'aGolden',
		`${a.name.replace(/[<>:"/\\|?*]/g, '')}.lnk`
	);
async function startMenuShortcut(a: App, target: string): Promise<void> {
	if (LNX) {
		if (D.menu) await linux.menuAdd(a, target, await iconPng(a.key));
		return;
	}
	try {
		const link = shortcutPath(a);
		await fs.mkdir(path.dirname(link), { recursive: true });
		// Electron only has a synchronous way to write a shortcut; it is one small file
		shell.writeShortcutLink(link, 'create', {
			target,
			cwd: path.dirname(target),
			description: a.name
		});
	} catch {}
}

/** "Start when I sign in" follows the setting */
async function applyStartup(): Promise<void> {
	if (LNX) {
		await linux.autostart(app.getName(), selfExe, D.startup, ['--hidden']);
		return;
	}
	try {
		app.setLoginItemSettings({
			openAtLogin: D.startup,
			path: selfExe || process.execPath,
			args: ['--hidden']
		});
	} catch {}
}

export { applyMenu, applyStartup, iconPng, startMenuShortcut };
