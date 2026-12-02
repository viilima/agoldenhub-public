/* Start with Windows / Start when I sign in: one entry in Windows' own list of programs that start when you sign in
 * (the same list as Task Manager → Startup apps), or one small file in ~/.config/autostart on Linux. Either starts the
 * app with --hidden (START_HIDDEN in base/), so its window stays out of the way until it is asked for. */
import { app } from 'electron';
import { exists, LNX } from '../base/index.js';
import { autostart, autostartFile } from './linux.js';

/** what the app is started with at sign-in */
export const HIDDEN_ARGS: readonly string[] = ['--hidden'];

/**
 * Puts this app into, or takes it out of, the programs that start when you sign in. `name`: the Linux entry's name;
 * `file`: this app's own .exe / AppImage ('' when it has none: Linux then does nothing, Windows uses the running
 * program). Never throws.
 */
export async function startAtSignIn(name: string, file: string, on: boolean): Promise<void> {
	if (LNX) {
		await autostart(name, file, on, [...HIDDEN_ARGS]);
		return;
	}
	try {
		app.setLoginItemSettings({
			openAtLogin: on,
			path: file || process.execPath,
			args: [...HIDDEN_ARGS]
		});
	} catch {}
}

/**
 * Does this app start when you sign in? Read from the system each time (Windows' login items, the Linux autostart
 * entry), so a change made elsewhere (Task Manager) shows. False without its own file.
 */
export async function startsAtSignIn(file: string): Promise<boolean> {
	if (!file) return false;
	if (LNX) return exists(autostartFile(file));
	try {
		return app.getLoginItemSettings({ path: file, args: [...HIDDEN_ARGS] }).openAtLogin;
	} catch {
		return false;
	}
}
