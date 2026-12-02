// What the host (packages/desktop/src/core/status.ts, or the Android app's Hub.java) sends back for "status", and
// how the page reads it: the answer is `unknown` when it arrives, and parseHubInfo turns it into these. docs/contract.md.
import { asNumber, asString, asStrings, isRecord } from '@agoldenhub/types';

export type Platform = 'windows' | 'linux' | 'android';

export interface AppEntry {
	key: string;
	name: string;
	/** an emoji, shown when the app has no icon file of its own */
	icon: string;
	desc: string;
	/** the GitHub repo of the app */
	repo: string;
	/** which devices have a version of it */
	platforms: 'both' | 'windows' | 'android';
	/** Linux: "X only" when only some systems have it, else "" */
	onlyOn: string;
	/** has this device a version of it? */
	here: boolean;
	installed: boolean;
	path: string;
	version: string;
	/** the newest version on GitHub, "" when unknown (or for apps that update themselves) */
	latest: string;
	latestError: string;
	selfUpdates: boolean;
	/** installed, and GitHub has a newer version (the host compares the versions) */
	updatable: boolean;
	installUrl: string;
	installHint: string;
	fixedPlace: boolean;
	service: boolean;
	/** how much it is used, to sort by */
	use: number;
	/** when it was last opened (ms), 0: never */
	last: number;
	running: boolean;
	/** "Run as administrator" is on */
	admin: boolean;
	/** what the app gains from running as administrator */
	adminCan: string[];
}

export interface HubInfo {
	/** '' before the first answer */
	platform: Platform | '';
	menu: boolean;
	installDir: string;
	installCustom: boolean;
	installDefault: string;
	version: string;
	hasToken: boolean;
	notify: boolean;
	useTrack: boolean;
	shortcut: boolean;
	startup: boolean;
	root: boolean;
	auto: boolean;
	/** when GitHub was last asked (ms), 0: never */
	checkedAt: number;
	apps: AppEntry[];
}

/** the switches of Settings that the host keeps (and `settings` saves) */
export type BooleanSetting =
	'notify' | 'startup' | 'useTrack' | 'shortcut' | 'menu' | 'root' | 'auto';

export interface InstallProgress {
	pct: number;
	text: string;
}

export interface InstallResult {
	ok: boolean;
	skipped?: boolean;
	note: string;
}

export const emptyHubInfo = (): HubInfo => ({
	platform: '',
	menu: false,
	installDir: '',
	installCustom: false,
	installDefault: '',
	version: '',
	hasToken: false,
	notify: false,
	useTrack: false,
	shortcut: false,
	startup: false,
	root: false,
	auto: false,
	checkedAt: 0,
	apps: []
});

function isPlatform(value: unknown): value is Platform {
	return value === 'windows' || value === 'linux' || value === 'android';
}

function parseApp(raw: unknown): AppEntry | null {
	if (!isRecord(raw) || typeof raw.key !== 'string') return null;
	const platforms = raw.platforms;
	return {
		key: raw.key,
		name: asString(raw.name),
		icon: asString(raw.icon),
		desc: asString(raw.desc),
		repo: asString(raw.repo),
		platforms: platforms === 'both' || platforms === 'windows' ? platforms : 'android',
		onlyOn: asString(raw.onlyOn),
		here: !!raw.here,
		installed: !!raw.installed,
		path: asString(raw.path),
		version: asString(raw.version),
		latest: asString(raw.latest),
		latestError: asString(raw.latestError),
		selfUpdates: !!raw.selfUpdates,
		updatable: !!raw.updatable,
		installUrl: asString(raw.installUrl),
		installHint: asString(raw.installHint),
		fixedPlace: !!raw.fixedPlace,
		service: !!raw.service,
		use: asNumber(raw.use),
		last: asNumber(raw.last),
		running: !!raw.running,
		admin: !!raw.admin,
		adminCan: asStrings(raw.adminCan)
	};
}

/** the host's answer to "status" (or the copy of it kept from last time); null when it isn't one */
export function parseHubInfo(raw: unknown): HubInfo | null {
	if (!isRecord(raw)) return null;
	const apps: AppEntry[] = [];
	if (Array.isArray(raw.apps))
		for (const entry of raw.apps) {
			const app = parseApp(entry);
			if (app) apps.push(app);
		}
	return {
		platform: isPlatform(raw.platform) ? raw.platform : '',
		menu: !!raw.menu,
		installDir: asString(raw.installDir),
		installCustom: !!raw.installCustom,
		installDefault: asString(raw.installDefault),
		version: asString(raw.version),
		hasToken: !!raw.hasToken,
		notify: !!raw.notify,
		useTrack: !!raw.useTrack,
		shortcut: !!raw.shortcut,
		startup: !!raw.startup,
		root: !!raw.root,
		auto: !!raw.auto,
		checkedAt: asNumber(raw.checkedAt),
		apps
	};
}

/** what the desktop app's status() answers: HubInfo without the Android-only switches */
export type DesktopStatus = Omit<HubInfo, 'platform' | 'root' | 'auto'> & {
	platform: 'windows' | 'linux';
};
