// The public aGolden apps (apps/app-store/svelte-app/static/catalog.json) and what each can do as administrator (apps/app-store/svelte-app/static/admin-can.json).
// Both are Vite assets: the ui build copies static/ next to the page, which both shells load (desktop: page/), so they can
// be read from there (the Android app reads the same catalog.json from its assets).
//   win: the release file for Windows, and the folder it lives in under C:\Users\<you>\aGolden
//        (zip: the release gives the app's whole folder zipped; it's unpacked into that folder, settings untouched)
//   linux: the release file for Linux (kept in ~/Applications) and its settings folder (~/.config; aGoldenTimer: ~/.local/share)
// admin-can.json: shown above "Turn it on" in the Run as administrator pop-up. An app that isn't listed gains nothing
// from it: its card has no switch, only "Nothing gained from admin!".
import path from 'node:path';
import { asStrings, isRecord, LNX, readJson, UI_BUILD } from '../base/index.js';
import type { App, HereApp } from '../base/index.js';

const readAsset = (name: string): Promise<unknown> => readJson(path.join(UI_BUILD, name));

// The bundled file is ours, not user input: checked lightly (a list of entries that have a key) and then taken as
// App[] once. ("on" is the one field not in the file: it is made just below.)
const isApps = (v: unknown): v is App[] =>
	Array.isArray(v) && v.every((e) => isRecord(e) && typeof e.key === 'string');

/** every app in the catalog: empty until loadCatalog() has filled it (start() waits for that before the window opens) */
export const APPS: App[] = [];
let ADMIN_CAN: Record<string, unknown> = {};

/* On Linux the same window and the same steps, with each app's AppImage in place of its exe (platform/linux.ts does the
   Linux side). Each app keeps the systems it has (for the "Windows and Android only" label); a.win then means "the file
   for this computer", so the rest of the code works unchanged for both. Apps without a Linux version show as not available. */
export function prepare(a: App, linux: boolean): void {
	a.on = [];
	if (a.win) a.on.push('Windows');
	if (a.linux) a.on.push('Linux');
	if (a.android) a.on.push('Android');
	if (linux)
		a.win =
			a.linux && a.source !== 'self'
				? { exe: a.linux.file, folder: a.linux.data, data: a.linux.data, home: a.linux.home }
				: null;
}

let loading: Promise<void> | null = null;
/** Reads catalog.json and admin-can.json (once: later calls share that read). Rejects when either is missing or
 * catalog.json isn't a list of apps: the app can't work without them. */
export function loadCatalog(): Promise<void> {
	return (loading ||= (async () => {
		const [catalog, adminFile] = await Promise.all([
			readAsset('catalog.json'),
			readAsset('admin-can.json')
		]);
		if (!isApps(catalog)) throw new Error('catalog.json is not a list of apps.');
		for (const a of catalog) prepare(a, LNX);
		ADMIN_CAN = isRecord(adminFile) ? adminFile : {};
		APPS.push(...catalog);
	})());
}

/** what an app can do only as administrator (lines for the pop-up), [] for none */
export const adminCan = (key: string): string[] => asStrings(ADMIN_CAN[key]);

/** the apps this computer can have (the ones with a file for it) */
export const installable = (): HereApp[] => APPS.filter((a): a is HereApp => !!a.win);

/** is this an app with a file for this computer? */
export const isHere = (a: App | undefined): a is HereApp => !!a?.win;

/** the app's folder name, lower case: how installed copies are told apart from copies sitting elsewhere */
export const folderKey = (a: HereApp): string => a.win.folder.toLowerCase();

/** the app with this key, or undefined */
export const findApp = (key: string): App | undefined => APPS.find((a) => a.key === key);
