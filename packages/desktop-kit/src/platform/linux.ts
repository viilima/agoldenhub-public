// An aGolden app on Linux: what Windows does with tasklist / taskkill / Start-menu shortcuts / the Run key, done the
// Linux way. Only used when process.platform is "linux". Everything stays in your own home folder (no admin, no sudo):
//   AppImages:             ~/Applications/<name>.AppImage (the usual place for AppImages)
//   app-menu entries:      ~/.local/share/applications/<file name>.desktop + an icon in ~/.local/share/icons
//   start when signing in: ~/.config/autostart/<file name>.desktop
// Each entry is named after the app's own file name, so different editions of the
// same app on one computer never touch each other's entries.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { exists, mapLimit, spawnDetached } from '../base/index.js';

const HOME = os.homedir();
const XDG_DATA = process.env.XDG_DATA_HOME || path.join(HOME, '.local', 'share');
const XDG_CONFIG = process.env.XDG_CONFIG_HOME || path.join(HOME, '.config');
export const APPS_DIR = path.join(HOME, 'Applications');
export const DATA_HOME = XDG_DATA;
const MENU_DIR = path.join(XDG_DATA, 'applications'),
	ICON_DIR = path.join(XDG_DATA, 'icons'),
	AUTO_DIR = path.join(XDG_CONFIG, 'autostart');

/** one running program: its process id, its file, and (read from its environment) the AppImage it came from */
interface Proc {
	pid: number;
	exe: string;
	img: string;
}

const base = (p: string | null | undefined): string =>
	path
		.basename((p ?? '').replace(/ \(deleted\)$/, ''))
		.toLowerCase()
		.replace(/\.(appimage|exe)$/i, '');
/* Your own running programs. An AppImage shows up twice: the small program that opens it (its file is the AppImage
   itself) and the app inside (told where it came from by APPIMAGE=...). Both count as that app. */
async function procs(withEnv: boolean): Promise<Proc[]> {
	const me = process.getuid ? process.getuid() : -1;
	let list: string[];
	try {
		list = await fs.readdir('/proc');
	} catch {
		return [];
	}
	// the processes are looked at 32 at a time: each is a few small reads of its own /proc folder
	const one = async (d: string): Promise<Proc | null> => {
		if (!/^\d+$/.test(d)) return null;
		const pid = +d;
		if (pid === process.pid) return null;
		try {
			if (me >= 0 && (await fs.stat(`/proc/${d}`)).uid !== me) return null;
		} catch {
			return null;
		}
		const [exe, env] = await Promise.all([
			fs.readlink(`/proc/${d}/exe`).catch(() => ''),
			withEnv ? fs.readFile(`/proc/${d}/environ`, 'latin1').catch(() => '') : ''
		]);
		const m = /(?:^|\0)APPIMAGE=([^\0]*)/.exec(env);
		return { pid, exe, img: m?.[1] ?? '' };
	};
	return (await mapLimit(list, 32, one)).filter((p): p is Proc => p !== null);
}
/** Names (lower case, without ".AppImage") of every program running under your account. */
export const names = async (): Promise<Set<string>> => {
	const s = new Set<string>();
	for (const p of await procs(true)) {
		if (p.exe) s.add(base(p.exe));
		if (p.img) s.add(base(p.img));
	}
	return s;
};
const pidsOf = async (file: string): Promise<number[]> => {
	const n = base(file);
	return (await procs(true))
		.filter((p) => base(p.exe) === n || base(p.img) === n)
		.map((p) => p.pid);
};
/** Closes an app: the normal way (SIGTERM, like clicking its X), or right away (force: SIGKILL). True when one was running. */
export const end = async (file: string, force?: boolean): Promise<boolean> => {
	const pids = await pidsOf(file);
	let hit = false;
	for (const pid of pids) {
		try {
			process.kill(pid, force ? 'SIGKILL' : 'SIGTERM');
			hit = true;
		} catch {}
	}
	return hit;
};
/* AppImages open themselves through FUSE. Many newer systems (Ubuntu 24.04 and later, for one) don't come with the
   libfuse2 the Electron apps' AppImages need: then the app is unpacked to a temporary folder and run from there instead
   (APPIMAGE_EXTRACT_AND_RUN, a standard AppImage switch: a few seconds slower to open, otherwise the same). */
let fuseOk: Promise<boolean> | null = null;
const fuse = (): Promise<boolean> =>
	(fuseOk ||= (async () => {
		const lib = await Promise.all(
			[
				'/usr/lib/x86_64-linux-gnu/libfuse.so.2',
				'/lib/x86_64-linux-gnu/libfuse.so.2',
				'/usr/lib64/libfuse.so.2',
				'/lib64/libfuse.so.2',
				'/usr/lib/libfuse.so.2'
			].map(exists)
		);
		return lib.some(Boolean) && (await exists('/dev/fuse'));
	})());
/** the environment for an AppImage this app starts: without this app's own AppImage variables, and run unpacked where there is no FUSE */
const childEnv = async (): Promise<NodeJS.ProcessEnv> => {
	const env: NodeJS.ProcessEnv = { ...process.env };
	for (const k of ['APPIMAGE', 'APPDIR', 'ARGV0', 'OWD']) delete env[k];
	if (!(await fuse())) env['APPIMAGE_EXTRACT_AND_RUN'] = '1';
	return env;
};

/** Starts an AppImage by itself (not through xdg-open, which may open the file in a text editor instead). */
export const launch = async (file: string, args?: string[]): Promise<void> => {
	await fs.chmod(file, 0o755).catch(() => {});
	const env = await childEnv();
	spawnDetached(file, args ?? [], { cwd: path.dirname(file), env });
};
/** Puts a new AppImage in place: written beside it first, then swapped in (a running AppImage can't be written over). */
export const place = async (tmp: string, target: string): Promise<void> => {
	await fs.mkdir(path.dirname(target), { recursive: true });
	const t = `${target}.new`;
	await fs.copyFile(tmp, t);
	await fs.chmod(t, 0o755);
	await fs.rename(t, target);
};
/**
 * The shell lines restartInto runs ($0: the AppImage, $1: seconds to wait): start it 2 s after this copy has quit, then
 * wait for its .ok; when it never comes (it crashed, hung or quit) and a .old is there, end it, put the .old back and
 * start that. Without a .old it just starts it.
 */
export const RESTART_SCRIPT = [
	'sleep 2',
	'rm -f "$0.ok"',
	'nohup "$0" >/dev/null 2>&1 & p=$!',
	'[ -e "$0.old" ] || exit 0',
	'i=0',
	'while [ "$i" -lt "$1" ]; do',
	'  if [ -e "$0.ok" ]; then rm -f "$0.old" "$0.ok"; exit 0; fi',
	'  kill -0 "$p" 2>/dev/null || break',
	'  sleep 1; i=$((i+1))',
	'done',
	'[ -e "$0.ok" ] && { rm -f "$0.old" "$0.ok"; exit 0; }',
	'kill "$p" 2>/dev/null; sleep 1',
	'mv -f "$0.old" "$0" && { nohup "$0" >/dev/null 2>&1 & }'
].join('\n');
/** An app updating itself: the new file is swapped in, and started again 2 seconds after this copy has quit; its .old
 * is put back if it doesn't confirm it started within `wait` seconds (RESTART_SCRIPT). */
export const restartInto = async (self: string, wait = 60): Promise<void> => {
	const env = await childEnv();
	spawnDetached('/bin/sh', ['-c', RESTART_SCRIPT, self, String(wait)], { env });
};

/* ---- app-menu entries */
const esc = (s: unknown): string => String(s).replace(/[\r\n]/g, ' ');
/**
 * One argument of an Exec= line (Desktop Entry spec): quoted, with `"` `` ` `` `$` `\` escaped inside the quotes, then
 * the line's own escaping on top (a value is a string, where `\\` is one backslash) and `%` as `%%` (a field code).
 */
const q = (p: unknown): string =>
	`"${String(p).replace(/(["`$\\])/g, '\\$1')}"`.replace(/\\/g, '\\\\').replace(/%/g, '%%');

/**
 * The program an Exec= value starts, as written by q() above or by another app (quoted or not): the string escapes
 * undone, then the quoting, then `%%`. '' when there is none.
 */
export function execProgram(value: string): string {
	const v = value
		.replace(/\\(.)/g, (_m, c: string) =>
			c === 's' ? ' ' : c === 'n' ? '\n' : c === 't' ? '\t' : c === 'r' ? '\r' : c
		)
		.trimStart();
	let prog = '';
	if (v.startsWith('"')) {
		let escaped = false;
		for (const c of v.slice(1)) {
			if (escaped) {
				prog += c;
				escaped = false;
			} else if (c === '\\') escaped = true;
			else if (c === '"') break;
			else prog += c;
		}
	} else prog = v.split(/\s/)[0] ?? '';
	return prog.replace(/%%/g, '%');
}

/** does this .desktop file's text start exactly `file` (not a file whose name only contains it)? */
export const startsFile = (text: string, file: string): boolean =>
	text.split(/\r?\n/).some((l) => l.startsWith('Exec=') && execProgram(l.slice(5)) === file);
const idOf = (file: string): string =>
	path
		.basename(file)
		.replace(/\.appimage$/i, '')
		.replace(/[^\w.-]/g, '');
const menuFile = (id: string): string => path.join(MENU_DIR, `${id}.desktop`);
const iconFile = (id: string): string => path.join(ICON_DIR, `${id}.png`);
/** an app-menu entry: what it shows, and the line `<mark[0]>=<mark[1]>` that says which app made it (menuRemove) */
export interface MenuEntry {
	name: string;
	comment: string;
	mark: readonly [key: string, value: string];
}
/** file: the AppImage; png: its icon. The entry's name is the file's name without .AppImage. */
export const menuAdd = async (e: MenuEntry, file: string, png: Buffer | null): Promise<boolean> => {
	const id = idOf(file);
	try {
		await fs.mkdir(MENU_DIR, { recursive: true });
		let icon = 'application-x-executable';
		if (png) {
			try {
				await fs.mkdir(ICON_DIR, { recursive: true });
				await fs.writeFile(iconFile(id), png);
				icon = iconFile(id);
			} catch {}
		}
		await fs.writeFile(
			menuFile(id),
			[
				'[Desktop Entry]',
				'Type=Application',
				`Name=${esc(e.name)}`,
				`Comment=${esc(e.comment)}`,
				`Exec=${q(file)}`,
				`Icon=${icon}`,
				'Terminal=false',
				'Categories=Utility;',
				`${e.mark[0]}=${esc(e.mark[1])}`,
				''
			].join('\n')
		);
		return true;
	} catch {
		return false;
	}
};
/** Removes the entry made for this file, only if it carries the `<markKey>=` line (made by the same app). */
export const menuRemove = async (file: string, markKey: string): Promise<void> => {
	const id = idOf(file),
		f = menuFile(id);
	try {
		if (!(await fs.readFile(f, 'utf8')).split(/\r?\n/).some((l) => l.startsWith(`${markKey}=`)))
			return;
	} catch {
		return;
	}
	await Promise.all([f, iconFile(id)].map((x) => fs.unlink(x).catch(() => {})));
};

/* ---- starting when you sign in (~/.config/autostart) */
/** the autostart entry made for this file */
export const autostartFile = (file: string): string => path.join(AUTO_DIR, `${idOf(file)}.desktop`);
export const autostart = async (
	name: string,
	file: string,
	on: boolean,
	args: string[]
): Promise<void> => {
	if (!file) return;
	const f = autostartFile(file);
	try {
		if (!on) {
			await fs.unlink(f);
			return;
		}
		await fs.mkdir(AUTO_DIR, { recursive: true });
		await fs.writeFile(
			f,
			[
				'[Desktop Entry]',
				'Type=Application',
				`Name=${esc(name)}`,
				`Exec=${[q(file)].concat(args).join(' ')}`,
				'Terminal=false',
				'X-GNOME-Autostart-enabled=true',
				''
			].join('\n')
		);
	} catch {}
};
/** Removes every "start when I sign in" entry that starts this file (an app may have made its own). */
export const autostartRemoveFor = async (file: string): Promise<number> => {
	let list: string[];
	try {
		list = await fs.readdir(AUTO_DIR);
	} catch {
		return 0;
	}
	const removed = await Promise.all(
		list
			.filter((f) => f.endsWith('.desktop'))
			.map(async (f) => {
				const p = path.join(AUTO_DIR, f);
				try {
					const t = await fs.readFile(p, 'utf8');
					if (startsFile(t, file)) {
						await fs.unlink(p);
						return true;
					}
				} catch {}
				return false;
			})
	);
	return removed.filter(Boolean).length;
};
