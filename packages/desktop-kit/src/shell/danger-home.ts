/* The Danger zone's Uninstall for an app that keeps everything in its own folder (~/aGolden/<app>: Settings, Files,
 * bin… platform/home.ts). Uninstall deletes that folder's contents (its settings, its helpers and anything else it put
 * there), its shortcuts and its start-at-sign-in entry; the files you saved (its Files folder) stay unless you tick
 * "Also delete my saved files" in the pop-up (unticked at first). Its .exe / AppImage goes only when it sits inside that
 * folder; otherwise the pop-up says where it is, to delete it yourself. A folder you picked yourself for its files
 * always stays. danger.ts uses this when the app passes `home`. */
import fs from 'node:fs';
import path from 'node:path';
import { fill as t } from '../base/index.js';

/** the folder where the files you saved with the app are */
export const FILES = 'Files';

/** is `f` inside folder `d` (not `d` itself)? */
export const inside = (f: string, d: string): boolean =>
	!!f &&
	!!d &&
	path
		.resolve(f)
		.toLowerCase()
		.startsWith(path.resolve(d).toLowerCase() + path.sep);

/** the files you saved in the app's own Files folder: how many, and how big */
export interface Saved {
	dir: string;
	n: number;
	size: string;
}
export function savedFiles(home: string): Saved {
	const dir = home ? path.join(home, FILES) : '';
	let n = 0,
		bytes = 0;
	const walk = (p: string): void => {
		let es: fs.Dirent[];
		try {
			es = fs.readdirSync(p, { withFileTypes: true });
		} catch {
			return;
		}
		for (const e of es) {
			const q = path.join(p, e.name);
			if (e.isDirectory()) walk(q);
			else if (e.isFile()) {
				n++;
				try {
					bytes += fs.statSync(q).size;
				} catch {}
			}
		}
	};
	if (dir) walk(dir);
	const size =
		bytes >= 1073741824
			? `${(bytes / 1073741824).toFixed(1)} GB`
			: bytes >= 1048576
				? `${(bytes / 1048576).toFixed(1)} MB`
				: `${Math.max(1, Math.round(bytes / 1024))} KB`;
	return { dir, n, size };
}

/** The Uninstall question's text: what goes, what stays, and where the app's own file is. */
export function homeUninstallText(name: string, home: string, file: string, gone: string): string {
	const f = savedFiles(home);
	const goes = [
		`${path.join(home, 'Settings')}  (${t('its settings')})`,
		`${path.join(home, 'bin')}  (${t('its helpers')})`
	].join('\n');
	const stays = `${
		f.n
			? `${f.dir}  (${t('{1} saved files, {2}; tick the box below to delete them too', String(f.n), f.size)})\n`
			: ''
	}${t('A folder you picked yourself for its files.')}`;
	const own = inside(file, home)
		? t("Its .exe is in the app's folder, so it goes too.")
		: `${t('The app itself stays where you put it; you can delete it yourself afterwards:')}\n${file}`;
	return `${t('{1} closes, and these are deleted:', name)}\n${goes}\n${gone}\n\n${t('These stay:')}\n${stays}\n\n${own}`;
}

/** what Uninstall deletes after the quit: every entry of the app's folder but Files (unless `alsoFiles`) */
export interface HomePlan {
	files: string[];
	dirs: string[];
	/** the app's own file is inside its folder (it goes with it) */
	inHome: boolean;
}
export function homePlan(
	home: string,
	file: string,
	dataDirs: string[],
	alsoFiles: boolean
): HomePlan {
	const files: string[] = [],
		dirs: string[] = [];
	let es: fs.Dirent[];
	try {
		es = fs.readdirSync(home, { withFileTypes: true });
	} catch {
		es = [];
	}
	for (const e of es) {
		if (e.name.toLowerCase() === FILES.toLowerCase() && !alsoFiles) continue;
		(e.isDirectory() ? dirs : files).push(path.join(home, e.name));
	}
	for (const d of dataDirs) if (!inside(d, home) && d !== home && !dirs.includes(d)) dirs.push(d);
	return { files, dirs, inHome: inside(file, home) };
}

/** the sentence shown once it is done (Linux: a notification; Windows: the command window) */
export function homeDoneText(name: string, home: string, file: string, keptFiles: boolean): string {
	return `${t('{1} is uninstalled.', name)}${
		keptFiles ? ` ${t('Your saved files stay in {1}', path.join(home, FILES))}` : ''
	}${inside(file, home) || !file ? '' : ` ${t('Its .exe is still here, delete it when you like: {1}', file)}`}`;
}
