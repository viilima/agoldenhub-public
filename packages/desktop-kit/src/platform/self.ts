/* aGolden kit: this app's OWN file (the portable .exe you run on Windows, the AppImage on Linux).
 * The portable .exe and the AppImage tell the program inside where they are through settings in its environment
 * (PORTABLE_EXECUTABLE_FILE / APPIMAGE …). A program started BY such an app inherits those settings, so an app opened
 * from another app saw that app's file as its own (its Uninstall, updates and pop-ups pointed at the other app's file).
 *   - portable() / appimage() / file(): the setting only when it really is this app's own (checked), else ""
 *   - clean(): call before anything else (main.ts): keeps this app's own values here, and removes them from the
 *     environment, so nothing this app starts (Open, shell.openPath, spawn…) can inherit them
 * The other shared files (shell/danger.ts, platform/single.ts, shell/tray.ts) use it. */
import path from 'node:path';
import { app } from 'electron';
import { isFile, isRecord, LNX, readJson } from '../base/index.js';
const KEYS = [
	'PORTABLE_EXECUTABLE_FILE',
	'PORTABLE_EXECUTABLE_DIR',
	'PORTABLE_EXECUTABLE_APP_FILENAME',
	'APPIMAGE',
	'APPDIR',
	'ARGV0',
	'OWD'
];
const saved: Record<string, string> = {};
for (const k of KEYS) saved[k] = process.env[k] ?? ''; // read once, when this file is first loaded
async function ownNames(): Promise<string[]> {
	const n = [
		path
			.basename(process.execPath)
			.replace(/\.exe$/i, '')
			.toLowerCase()
	];
	try {
		const p = await readJson(path.join(app.getAppPath(), 'package.json'));
		if (isRecord(p)) {
			if (typeof p['name'] === 'string') n.push(p['name'].toLowerCase());
			if (typeof p['productName'] === 'string') n.push(p['productName'].toLowerCase());
		}
	} catch {}
	return n;
}
// Windows: the portable launcher names the program it unpacked (PORTABLE_EXECUTABLE_APP_FILENAME); another app's doesn't match ours
export const portable = async (): Promise<string> => {
	if (process.platform !== 'win32') return '';
	const f = saved['PORTABLE_EXECUTABLE_FILE'],
		n = (saved['PORTABLE_EXECUTABLE_APP_FILENAME'] ?? '').toLowerCase();
	if (!f || !n || !(await ownNames()).includes(n) || !(await isFile(f))) return '';
	return f;
};
// Linux: the AppImage's own files are mounted at APPDIR; this program has to run from inside it
export const appimage = async (): Promise<string> => {
	if (process.platform !== 'linux') return '';
	const f = saved['APPIMAGE'],
		d = saved['APPDIR'];
	if (
		!f ||
		!d ||
		!path.resolve(process.execPath).startsWith(path.resolve(d) + path.sep) ||
		!(await isFile(f))
	)
		return '';
	return f;
};
export const file = async (): Promise<string> => (await portable()) || (await appimage());
/** this app's own file as Uninstall sees it: the AppImage, the portable .exe, or a built (unzipped) .exe; '' from source */
export const ownFile = async (): Promise<string> =>
	LNX ? appimage() : (await portable()) || (app.isPackaged ? process.execPath : '');
export const clean = (): void => {
	for (const k of KEYS) delete process.env[k];
};
