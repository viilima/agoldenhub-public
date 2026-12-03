import path from 'node:path';
import fs from 'node:fs/promises';
import { app } from 'electron';
import {
	asBoolean,
	errorCode,
	errorMessage,
	isRecord,
	readJson,
	serial,
	writeFileAtomic,
	writeFileAtomicSync
} from '../base/index.js';
import { ulog } from './log.js';
import type { Latest, Settings, SettingsBucket, UseDay } from '../base/index.js';
const dataFile = (): string => path.join(app.getPath('userData'), 'hub.json');
/** what a first start has: every switch off, nothing found or asked yet */
const defaults = (): Settings => ({
	notify: false,
	useTrack: false,
	shortcut: false,
	startup: false,
	paths: {},
	latest: {},
	checkedAt: 0,
	notified: {},
	installedVer: {}
});
const D: Settings = defaults();
/** D[name], made as an empty object the first time (the optional parts of the saved settings) */
function bucket<N extends SettingsBucket>(name: N): NonNullable<Settings[N]> {
	// the {} is the empty record of whichever part `name` is: its keys are only ever added by the caller
	return (D[name] ||= {} as NonNullable<Settings[N]>);
}

// ---- reading hub.json: it is on disk, so it is `unknown` until narrowed. A field of the wrong shape (an old version,
// a hand edit, a half-written file) falls back to its default instead of breaking every status() after it.

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const optStr = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
const optNum = (v: unknown): number | undefined =>
	typeof v === 'number' && Number.isFinite(v) ? v : undefined;

/** a record of `v`'s own entries that `item` turns into a value (undefined: dropped); never `__proto__` & co. */
function recordOf<T>(v: unknown, item: (x: unknown) => T | undefined): Record<string, T> {
	const out: Record<string, T> = {};
	if (!isRecord(v)) return out;
	for (const [k, x] of Object.entries(v)) {
		const got = item(x);
		if (got !== undefined && k !== '__proto__')
			Object.defineProperty(out, k, {
				value: got,
				enumerable: true,
				writable: true,
				configurable: true
			});
	}
	return out;
}
const str = (x: unknown): string | undefined => optStr(x);
const latestOf = (x: unknown): Latest | undefined => {
	if (!isRecord(x)) return undefined;
	const l: Latest = {};
	const fields = {
		version: optStr,
		url: optStr,
		sha: optStr,
		etag: optStr,
		asset: optStr,
		error: optStr
	};
	for (const [k, f] of Object.entries(fields)) {
		const v = f(x[k]);
		if (v !== undefined) Object.assign(l, { [k]: v });
	}
	const size = optNum(x['size']),
		at = optNum(x['at']);
	if (size !== undefined) l.size = size;
	if (at !== undefined) l.at = at;
	return l;
};
const installedOf = (x: unknown): Settings['installedVer'][string] | undefined => {
	if (!isRecord(x) || typeof x['version'] !== 'string' || typeof x['path'] !== 'string')
		return undefined;
	return { version: x['version'], path: x['path'], sig: optStr(x['sig']) };
};
const useDayOf = (x: unknown): UseDay | undefined =>
	isRecord(x) ? { min: num(x['min']), opens: num(x['opens']) } : undefined;
const verOf = (x: unknown): { sig: string; v: string } | undefined =>
	isRecord(x) && typeof x['sig'] === 'string' && typeof x['v'] === 'string'
		? { sig: x['sig'], v: x['v'] }
		: undefined;

/**
 * hub.json's content as Settings: every known field narrowed to its type (a wrong one gives its default), unknown
 * fields dropped, and `__proto__` never becomes a key.
 */
function parseSettings(raw: unknown): Settings {
	const s = defaults();
	if (!isRecord(raw)) return s;
	s.notify = asBoolean(raw['notify']);
	s.useTrack = asBoolean(raw['useTrack']);
	s.shortcut = asBoolean(raw['shortcut']);
	s.startup = asBoolean(raw['startup']);
	if (typeof raw['menu'] === 'boolean') s.menu = raw['menu'];
	if (typeof raw['installDir'] === 'string') s.installDir = raw['installDir'];
	s.paths = recordOf(raw['paths'], str);
	s.latest = recordOf(raw['latest'], latestOf);
	s.checkedAt = num(raw['checkedAt']);
	s.notified = recordOf(raw['notified'], str);
	s.installedVer = recordOf(raw['installedVer'], installedOf);
	if (isRecord(raw['admin']))
		s.admin = recordOf(raw['admin'], (x) => (x === true ? true : undefined));
	if (isRecord(raw['use'])) s.use = recordOf(raw['use'], (x) => recordOf(x, useDayOf));
	if (isRecord(raw['lastOpened'])) s.lastOpened = recordOf(raw['lastOpened'], optNum);
	if (isRecord(raw['lastFront'])) s.lastFront = recordOf(raw['lastFront'], optNum);
	if (isRecord(raw['verCache'])) s.verCache = recordOf(raw['verCache'], verOf);
	return s;
}

async function loadData(): Promise<void> {
	let raw: unknown;
	try {
		raw = await readJson(dataFile());
	} catch (e) {
		// no hub.json yet: the defaults stay. One that can't be read is kept as hub.json.bad (the next save would
		// overwrite it) and the defaults stay too.
		if (errorCode(e) === 'ENOENT') return;
		const bad = `${dataFile()}.bad`;
		await fs.rename(dataFile(), bad).catch(() => {});
		ulog(
			`hub.json couldn't be read (${errorMessage(e)}): kept as ${bad}, starting with the defaults`
		);
		return;
	}
	if (isRecord(raw)) Object.assign(D, parseSettings(raw));
}
/**
 * Writes D to hub.json. Saves never overlap: one asked for while another is being written waits for it, and several
 * asked for meanwhile become one write of the newest settings. Resolves once that write is done; never rejects.
 */
const save = serial(() => writeFileAtomic(dataFile(), JSON.stringify(D)));
/** resolves once the saves asked for so far are written (the quit waits for it) */
const saved = (): Promise<void> => save.idle();
/** Writes D now, synchronously: for Windows shutting down or signing out, when 'before-quit' never comes. Never throws. */
function saveNow(): void {
	try {
		writeFileAtomicSync(dataFile(), JSON.stringify(D));
	} catch {}
}

export { D, loadData, parseSettings };
export { save, saved, saveNow };

export { bucket };
