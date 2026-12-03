import {
	C_ROOT,
	confirmBox,
	D,
	DEFAULT_ROOT,
	findApp,
	findExe,
	folderKey,
	installRoot,
	isHere,
	LEGACY,
	save
} from '../core/index.js';
import {
	errorCode,
	errorMessage,
	exists,
	isDir,
	LNX,
	run,
	state,
	sys32,
	THIS_MACHINE,
	type HereApp
} from '../base/index.js';
import path from 'node:path';
import fs from 'node:fs/promises';
import { app } from 'electron';
import { linux, parseRegQuery, runEntryExe } from '../platform/index.js';
import { progress } from './download.js';
import { busy } from './install.js';
import { closeApp, closeGently } from './processes.js';
import { shortcutPath } from './system.js';
/** the settings folders an app keeps (deleted too when asked) */
function dataFolders(a: HereApp): string[] {
	if (!LNX) return [path.join(app.getPath('appData'), a.win.data || a.name)];
	return [...new Set([a.win.data, a.win.folder].filter((d): d is string => !!d))].map((d) =>
		path.join(a.win.home === 'share' ? linux.DATA_HOME : app.getPath('appData'), d)
	);
}

/** what the uninstall question says apart from its title */
async function question(a: HereApp, exe: string): Promise<string> {
	const timer = a.key === 'flipfuse' ? "\n\nA timer that's running stops." : '';
	const again = '\n\nYou can install it again from aGoldenHub any time.';
	if (LNX)
		return `It's closed if it's open, removed from the app menu and from starting when you sign in, and ${exe} is deleted.${timer}${again}`;
	const files = path.join(path.dirname(exe), 'Files');
	const kept = (await exists(files)) ? `\n\nWhat you saved with it stays, in ${files}.` : '';
	return `It's closed if it's open, removed from the Start menu and from starting with Windows, and ${exe} is deleted.${timer}${kept}${again}`;
}

/**
 * Is the exe's folder the app's own (<install folder>\<app folder>\<app exe>), whose other files go with it? Only
 * when both the folder and the file have the app's own names and the folder sits in one of the install folders: a file
 * located by hand under another name (Settings → Locate), or an aGoldenTimer folder in Downloads, never takes its folder
 * with it. `roots`: the install folders (the current one, C:\Users\<you>\aGolden, C:\aGolden, the old place).
 */
export const wipesFolder = (a: HereApp, exe: string, roots: string[]): boolean => {
	const dir = path.dirname(exe);
	const parent = path.resolve(path.dirname(dir)).toLowerCase();
	return (
		path.basename(dir).toLowerCase() === folderKey(a) &&
		path.basename(exe).toLowerCase() === a.win.exe.toLowerCase() &&
		roots.some((r) => !!r && path.resolve(r).toLowerCase() === parent)
	);
};
/** every folder apps are installed in (wipesFolder's `roots`) */
const installRoots = async (): Promise<string[]> => [
	await installRoot(),
	DEFAULT_ROOT(),
	C_ROOT(),
	LEGACY()
];

/** Windows: closes it, removes its startup entry, Start menu shortcut, exe and folder (never its Files folder) */
async function removeWindows(a: HereApp, exe: string): Promise<void> {
	const exeName = path.basename(exe);
	await closeApp(exeName);
	// "start with Windows": Run entries that point at this exe
	{
		const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
		const { out } = await run(sys32('reg.exe'), ['query', RUN_KEY]);
		const want = exeName.toLowerCase();
		const names = parseRegQuery(out)
			.filter((r) => runEntryExe(r.data) === want) // the same exe, not one whose name only contains it
			.map((r) => r.name);
		await Promise.all(names.map((n) => run(sys32('reg.exe'), ['delete', RUN_KEY, '/v', n, '/f'])));
	}
	// the Start menu shortcut
	await fs.unlink(shortcutPath(a)).catch(() => {});
	// the exe (Windows can take a moment to let go of a closed one)
	let gone = false;
	for (let i = 0; i < 20 && !gone; i++) {
		try {
			await fs.unlink(exe);
			gone = true;
		} catch (e) {
			if (errorCode(e) === 'ENOENT') gone = true;
			else {
				if (i === 4) await closeApp(exeName);
				await new Promise<void>((res) => setTimeout(res, 500));
			}
		}
	}
	if (!gone)
		throw new Error(
			`Windows still has ${exeName} open, so it couldn't be deleted. Restart the PC and try again.`
		);
	// its own folder (only the app's usual folder, never Desktop / Downloads where you may have put it yourself), but
	// never its Files folder: what you saved with the app stays (<install folder>\<app>\Files), and so does the folder then
	if (wipesFolder(a, exe, await installRoots())) {
		const dir = path.dirname(exe);
		const list = await fs.readdir(dir).catch((): string[] => []);
		await Promise.all(
			list
				.filter((n) => n.toLowerCase() !== 'files')
				.map((n) => fs.rm(path.join(dir, n), { recursive: true, force: true }).catch(() => {}))
		);
		await fs.rmdir(dir).catch(() => {});
	}
}

/** Linux: asks it to close, removes its app-menu and autostart entries, then the AppImage */
async function removeLinux(exe: string): Promise<void> {
	await closeGently(path.basename(exe));
	await Promise.all([linux.autostartRemoveFor(exe), linux.menuRemove(exe)]);
	try {
		await fs.unlink(exe);
	} catch (e) {
		if (errorCode(e) !== 'ENOENT')
			throw new Error(`Couldn't delete ${exe} (${errorCode(e) || errorMessage(e)}).`, { cause: e });
	}
}

/** what the page shows after an uninstall: a sentence, or that the person said no */
type UninstallResult = { cancelled: true } | { note: string };
async function uninstall(key: string): Promise<UninstallResult> {
	const a = findApp(key);
	if (!isHere(a) || key === 'hub') throw new Error("That can't be uninstalled from here.");
	if (busy(key))
		throw new Error(
			`${a.name} is being installed or updated. Wait until it's done, then try again.`
		);
	const exe = await findExe(a);
	if (!exe) throw new Error(`${a.name} isn't installed on this ${THIS_MACHINE}.`);
	const dataDirs = dataFolders(a);
	const [detail, hasData] = await Promise.all([
		question(a, exe),
		Promise.all(dataDirs.map(isDir)).then((found) => found.includes(true))
	]);
	const r = await confirmBox({
		title: `Uninstall ${a.name}`,
		message: `Uninstall ${a.name} from this ${THIS_MACHINE}?`,
		detail,
		...(hasData && { checkboxLabel: 'Also delete its settings and saved data' }),
		checkboxChecked: false,
		buttons: ['Uninstall', 'Cancel']
	});
	if (r.response !== 0) return { cancelled: true };
	progress(key, 100, `Uninstalling ${a.name}…`);
	await (LNX ? removeLinux(exe) : removeWindows(a, exe));
	if (r.checkboxChecked)
		await Promise.all(
			dataDirs.map((d) => fs.rm(d, { recursive: true, force: true }).catch(() => {}))
		);
	delete D.paths[key];
	delete D.installedVer[key];
	delete D.notified[key];
	state.exeMap = null;
	await save();
	return {
		note: `${a.name} is uninstalled${
			r.checkboxChecked
				? ', with its settings and data.'
				: '. Its settings are kept in case you install it again.'
		}`
	};
}

export { uninstall };
