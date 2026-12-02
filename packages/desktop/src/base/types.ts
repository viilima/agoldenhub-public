// The shapes the desktop app passes around. Type-only: this file has no runtime code.
import type { BrowserWindow, Tray } from 'electron';
import type { ChildProcess } from 'node:child_process';
import type {
	AppEntry,
	CatalogEntry,
	DesktopStatus,
	WinFile
} from '@agoldenhub/app-store-svelte-app/contract';

/** one entry of catalog.json, plus the systems it has for the "Windows and Android only" label (made when the
 * catalog loads) */
export interface App extends CatalogEntry {
	on: string[];
}

/** an app that has a file for this computer */
export type HereApp = App & { win: WinFile };

/** what GitHub last said about an app's newest release (hub.json "latest") */
export interface Latest {
	version?: string;
	url?: string;
	size?: number;
	sha?: string;
	at?: number;
	etag?: string;
	asset?: string;
	error?: string;
}

interface InstalledVersion {
	version: string;
	path: string;
	sig?: string | undefined;
}

export interface UseDay {
	min: number;
	opens: number;
}

/** hub.json: what the app remembers between runs */
export interface Settings {
	notify: boolean;
	useTrack: boolean;
	shortcut: boolean;
	startup: boolean;
	menu?: boolean;
	installDir?: string;
	paths: Record<string, string>;
	latest: Record<string, Latest>;
	checkedAt: number;
	notified: Record<string, string>;
	installedVer: Record<string, InstalledVersion>;
	admin?: Record<string, boolean>;
	use?: Record<string, Record<string, UseDay>>;
	lastOpened?: Record<string, number>;
	lastFront?: Record<string, number>;
	verCache?: Record<string, { sig: string; v: string }>;
}

/** the optional parts of Settings that are objects keyed by name */
export type SettingsBucket = 'admin' | 'use' | 'lastOpened' | 'lastFront' | 'verCache';

/** what status() tells the page and the tray menu: the contract in apps/app-store/svelte-app/src/lib/contract */
export type AppStatus = AppEntry;
export type Status = DesktopStatus;

/** What several modules share and change while the app runs (see base/index.ts) */
export interface SharedState {
	win: BrowserWindow | null;
	tray: Tray | null;
	quitting: boolean;
	token: string;
	rootOk: boolean | null;
	lastApps: AppStatus[];
	fgProc: ReturnType<typeof setInterval> | null;
	exeMap: Record<string, string> | null;
}

export type { ChildProcess };

/** the answer of run(): `ok` is false when the program failed or ran out of time */
export interface RunResult {
	ok: boolean;
	out: string;
}
