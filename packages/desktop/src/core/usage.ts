import { notifyApps } from './events.js';
import { APPS, findApp, isHere } from './catalog.js';
import { bucket, D, save } from './settings.js';
import { aghelper as AH } from '../platform/index.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import { app } from 'electron';
import { findExe } from './locations.js';
import { state } from '../base/index.js';
import type { UseDay } from '../base/index.js';
import { helperAsk, helperStart } from './procs.js';
const usedCache: Record<string, { at: number; t: number }> = {};
// NOTE_USE: whether aGoldenHub keeps (saves) which apps you open and use. Off: apps opened from here this session are
// remembered in memory only (openedNow), and nothing about use is written.
const NOTE_USE = (): boolean => D.useTrack;
const openedNow: Record<string, number> = {};
const noted = (k: string): number =>
	Math.max(
		openedNow[k] || 0,
		NOTE_USE()
			? Math.max((D.lastOpened && D.lastOpened[k]) || 0, (D.lastFront && D.lastFront[k]) || 0)
			: 0
	);
/** when the app was last used: opened from here, in front, or its window or tray settings written */
async function lastUsed(x: { key: string }): Promise<number> {
	const hit = usedCache[x.key];
	const live = noted(x.key);
	if (hit && Date.now() - hit.at < 120000) return Math.max(hit.t, live); // the files are looked at every 2 minutes at most
	const t = await lastUsedNow(x);
	usedCache[x.key] = { at: Date.now(), t };
	return t;
}
async function lastUsedNow(x: { key: string }): Promise<number> {
	const a = findApp(x.key);
	const files: string[] = [];
	for (const n of a ? [a.name, a.win && a.win.folder] : [])
		if (n)
			for (const f of ['window.json', 'tray.json'])
				files.push(path.join(app.getPath('appData'), n, f));
	const times = await Promise.all(
		files.map((f) =>
			fs.stat(f).then(
				(st) => st.mtimeMs,
				() => 0
			)
		)
	);
	// opened from here, or last the window in front (only what's noted): read after the files, so it is the newest
	return Math.max(noted(x.key), ...times);
}
function noteOpened(key: string): void {
	openedNow[key] = Date.now();
	if (NOTE_USE()) {
		bucket('lastOpened')[key] = Date.now();
		useOf(key).opens++;
		void save();
	}
	notifyApps();
}
/** r[k] when r has it as its own key, else a new one made and kept there (never an inherited one: `__proto__`, …) */
function ownOr<T>(r: Record<string, T>, k: string, make: () => T): T {
	const v = Object.hasOwn(r, k) ? r[k] : undefined;
	if (v !== undefined) return v;
	const made = make();
	Object.defineProperty(r, k, {
		value: made,
		enumerable: true,
		writable: true,
		configurable: true
	});
	return made;
}
/** today's use of an app (a catalog key) */
const useOf = (key: string): UseDay => {
	const day = new Date().toISOString().slice(0, 10);
	return ownOr(
		ownOr(bucket('use'), key, () => ({})),
		day,
		() => ({ min: 0, opens: 0 })
	);
};
/** the first day still counted: use older than 60 days is neither scored nor kept */
const cutDay = (): string => new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
/** how much an app was used in the last 60 days (minutes in front, plus 5 per open); reads only */
function useScore(key: string): number {
	const u = (D.use || {})[key];
	if (!u) return 0;
	const cut = cutDay();
	let s = 0;
	for (const [d, v] of Object.entries(u)) if (d >= cut) s += v.min + v.opens * 5;
	return Math.round(s);
}
/** forgets the days older than 60 (once at start; saved with the next save) */
function pruneUse(): void {
	const cut = cutDay();
	for (const days of Object.values(D.use || {}))
		for (const d of Object.keys(days)) if (d < cut) Reflect.deleteProperty(days, d);
}
const fgSince: Record<string, number> = {};
let fgLast = '',
	fgDirty = 0;
/** exe name -> app key for the apps found here (`found`: app key -> path, already looked up), kept on state.exeMap */
async function exeKeys(found?: Record<string, string>): Promise<Record<string, string>> {
	const m: Record<string, string> = {};
	const here = APPS.filter(isHere).filter((a) => a.key !== 'hub');
	const paths = found
		? here.map((a) => found[a.key])
		: await Promise.all(here.map((a) => findExe(a)));
	for (const [i, a] of here.entries()) {
		const p = paths[i];
		if (p)
			m[
				path
					.basename(p)
					.replace(/\.exe$/i, '')
					.toLowerCase()
			] = a.key;
	}
	return (state.exeMap = m);
}
function trackUse(): void {
	if (process.platform !== 'win32' || state.fgProc) return;
	helperStart();
	const tick = async (): Promise<void> => {
		const ans = await helperAsk('fg', 3000);
		if (ans === null) {
			if (!AH.available()) stopTracking();
			return;
		}
		const name = ans.trim().toLowerCase();
		const map = state.exeMap || (await exeKeys());
		// tracking may have been turned off while this tick waited: nothing more is noted (forgetUsage already ran)
		if (!state.fgProc || !D.useTrack) return;
		const key = Object.hasOwn(map, name) ? map[name] : undefined;
		if (!key) {
			fgLast = '';
			return;
		}
		const u = useOf(key);
		u.min += 0.5;
		if (fgLast !== key && Date.now() - (fgSince[key] || 0) > 10 * 60000) u.opens++;
		fgSince[key] = Date.now();
		fgLast = key;
		const front = bucket('lastFront');
		const lastFront = front[key];
		if (!lastFront || lastFront < Date.now() - 60000) {
			front[key] = Date.now();
			notifyApps();
		}
		if (++fgDirty >= 10) {
			fgDirty = 0;
			void save();
		}
	};
	state.fgProc = setInterval(() => {
		void tick();
	}, 30000);
}

/** what use tracking noted since the last save is written (on quit) */
export async function saveUsage(): Promise<void> {
	if (fgDirty) await save();
}

export { exeKeys, lastUsed, noteOpened, pruneUse, trackUse, useScore };

/** stops watching which program is in front */
export function stopTracking(): void {
	if (state.fgProc) clearInterval(state.fgProc);
	state.fgProc = null;
}

/** "Sort my apps by how much I use them" is off: what was noted before is forgotten */
export function forgetUsage(): void {
	if (!(D.use || D.lastOpened || D.lastFront)) return;
	delete D.use;
	delete D.lastOpened;
	delete D.lastFront;
	void save();
}
