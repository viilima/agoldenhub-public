// The way in to this folder from outside it. Small shared pieces every other folder builds on: the state, the paths,
// helpers (most of them from @agoldenhub/desktop-kit, which every aGolden desktop app shares). Imports nothing from this app.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { LNX, PRELOAD } from '@agoldenhub/desktop-kit/base';
import type { SharedState } from './types.js';

export type * from './types.js';
export {
	asBoolean,
	asString,
	asStrings,
	errorCode,
	errorMessage,
	errorName,
	isRecord,
	prop,
	sleep
} from '@agoldenhub/types';
// the helpers and page trust checks every aGolden desktop app shares
export {
	argBool,
	argStr,
	cmdSafe,
	createRouter,
	exists,
	fill,
	isDir,
	isFile,
	isInternalNavigation,
	isTrustedSender,
	isWebUrl,
	LNX,
	mapLimit,
	keepBackup,
	readJson,
	readJsonKept,
	readJsonSync,
	run,
	serial,
	sha256File,
	spawnDetached,
	START_HIDDEN,
	sys32,
	writeFileAtomic,
	writeFileAtomicSync
} from '@agoldenhub/desktop-kit/base';
export type {
	CallArgs,
	CallTable,
	KeptJson,
	RunResult,
	Serial
} from '@agoldenhub/desktop-kit/base';

// Where the files the app loads from itself live, relative to this package's root folder (packages/desktop, or
// node_modules/@agoldenhub/desktop in the asar when packaged). page/ is the SvelteKit page from apps/app-store/svelte-app, copied in by
// scripts/copy-page.mjs (npm run build). What belongs to one desktop app (update-config.json, the Windows helper) is
// found from app.getAppPath() instead: apps/app-store/windows or apps/app-store/linux-appimage.

const ROOT = path.resolve(import.meta.dirname, '..', '..');

/** the page, what Vite copies next to it from apps/app-store/svelte-app/static/ (shared with the Android app), and the app icons */
export const UI_BUILD = path.join(ROOT, 'page');
export const UI_INDEX = path.join(UI_BUILD, 'index.html');
/** the same page as a URL: the only sender the page's IPC channels trust */
export const UI_URL = pathToFileURL(UI_INDEX).href;
export const ICON = path.join(UI_BUILD, 'icon.png');
/** the app icons the page shows (apps/app-store/svelte-app/src/lib/assets/apps/<key>.png), also used for the tray menu and Linux app menu */
export const APP_ICONS = path.join(UI_BUILD, 'apps');
/** the page's bridge: the kit's preload.cjs, which every aGolden desktop app's window loads */
export { PRELOAD };

// What several modules share and change while the app runs. An ES module can't assign to a name it imported, so
// anything that more than one file writes lives on this object. Everything else stays private to its own file.
export const state: SharedState = {
	/** the main BrowserWindow, null before it opens */
	win: null,
	/** the tray icon, null while it isn't made (or can't be) */
	tray: null,
	/** true once the app is on its way out: the X and the tray then stop asking */
	quitting: false,
	/** GitHub token from update-config.json (CI writes it), '' without one */
	token: '',
	/** whether the default install folder can be written: null = not looked at yet */
	rootOk: null,
	/** the last list of apps `status()` made, for the tray menu */
	lastApps: [],
	/** the timer that watches which program is in front (use tracking), null while off */
	fgProc: null,
	/** exe name (without .exe) -> app key, null: made again on the next use */
	exeMap: null
};

// Small things more than one file needed.

export const OSN = LNX ? 'Linux' : 'Windows';
/** how messages call the machine the app runs on */
export const THIS_MACHINE = LNX ? 'computer' : 'PC';
