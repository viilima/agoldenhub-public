import { APPS } from './catalog.js';
import { ulog } from './log.js';
import { bucket, save } from './settings.js';
import { LNX, run, sys32 } from '../base/index.js';
import fs from 'node:fs/promises';
import { aghelper as AH, linux } from '../platform/index.js';
const helperStart = (): void => {
	void AH.start((line) => {
		ulog(`helper: ${line}`);
	}); // never rejects; ask() waits for it when it needs the answer
};
const helperAsk = (cmd: string, ms?: number): Promise<string | null> => AH.ask(cmd, ms);
let procsAt = 0,
	procsBusy: Promise<Set<string>> | null = null,
	procsLast: Set<string> | null = null;
function procNames(fresh?: boolean): Promise<Set<string>> {
	if (!fresh && procsLast && Date.now() - procsAt < 1500) return Promise.resolve(procsLast);
	// one look at a time: a call while one runs shares its answer (it is only moments old)
	return (procsBusy ||= readProcNames().finally(() => {
		procsBusy = null;
	}));
}
async function readProcNames(): Promise<Set<string>> {
	let set: Set<string> | null = null;
	if (LNX)
		set = await linux.names(); // read straight from /proc (a few ms)
	else {
		const ans = await helperAsk('ps', 3000);
		if (ans)
			set = new Set(
				ans
					.split('|')
					.map((n) => n.toLowerCase())
					.filter(Boolean)
			);
		if (!set || !set.size) {
			const { ok, out } = await run(sys32('tasklist.exe'), ['/FO', 'CSV', '/NH'], {
				maxBuffer: 8 * 1024 * 1024
			});
			set = ok
				? new Set(
						out
							.split(/\r?\n/)
							.map((l) => /^"([^"]+)"/.exec(l)?.[1])
							.filter((n): n is string => !!n)
							.map((n) => n.toLowerCase().replace(/\.exe$/, ''))
					)
				: null;
		}
	}
	if (set) {
		procsLast = set;
		procsAt = Date.now();
	}
	return set || new Set<string>();
}
// these don't answer a second launch by showing themselves
const NOT_ELECTRON = new Set(['flipfuse']);
const exeBase = (exeName: string | null | undefined): string =>
	(exeName ?? '').toLowerCase().replace(/\.(exe|appimage)$/, '');
/**
 * The version stamped in each of these programs (Windows; read through the helper, cached by size and time). `paths` is
 * every app found here, so a cached path not among them (an app moved or uninstalled) is forgotten.
 */
async function fileVersions(paths: string[]): Promise<Record<string, string>> {
	const verCache = bucket('verCache');
	const wanted = new Set(paths);
	let changed = false;
	for (const p of Object.keys(verCache))
		if (!wanted.has(p)) {
			Reflect.deleteProperty(verCache, p);
			changed = true;
		}
	const out: Record<string, string> = {},
		todo: string[] = [],
		sig: Record<string, string> = {};
	await Promise.all(
		paths.map(async (p) => {
			try {
				const st = await fs.stat(p);
				sig[p] = `${st.size}:${Math.round(st.mtimeMs)}`;
			} catch {
				return;
			}
			const c = verCache[p];
			if (c && c.sig === sig[p] && c.v) out[p] = c.v;
			else todo.push(p);
		})
	);
	if (todo.length) {
		const got = await psVersions(todo);
		for (const p of todo)
			if (got[p]) {
				out[p] = got[p];
				verCache[p] = { sig: sig[p] ?? '', v: got[p] };
				changed = true;
			}
	}
	// only a change is worth a write (a file without a version is asked again next time, as before)
	if (changed) void save();
	return out;
}
async function psVersions(paths: string[]): Promise<Record<string, string>> {
	if (!paths.length || LNX) return {}; // an AppImage has no version stamped in it: the one aGoldenHub installed is used
	const res: Record<string, string> = {};
	for (const p of paths) {
		const v = /[\r\n|]/.test(p) ? null : await helperAsk(`ver|${p}`, 4000);
		if (v && /^\d+\.\d+\.\d+$/.test(v.trim())) res[p] = v.trim();
	}
	return res;
}

/** is a program with this exe name open right now? */
async function isRunning(exeName: string): Promise<boolean> {
	return (await procNames(true)).has(exeBase(exeName));
}
/** the keys of the apps that are open right now */
async function runningKeys(): Promise<string[]> {
	const names = await procNames();
	return APPS.filter((a) => a.win && a.key !== 'hub' && names.has(exeBase(a.win.exe))).map(
		(a) => a.key
	);
}

export {
	NOT_ELECTRON,
	exeBase,
	fileVersions,
	helperAsk,
	helperStart,
	isRunning,
	procNames,
	runningKeys
};
