// What can be worked out from the list of apps alone: statuses, order, and the words shown about versions.
import { tidyVersion } from '@agoldenhub/types';
import { type AppEntry, type Platform } from '#lib/contract/index.js';

// each app's own icon (small copies, so the list looks the same on Windows and Android), inlined into the page
const appIcons = import.meta.glob<string>('#lib/assets/apps/*.png', {
	eager: true,
	import: 'default'
});

/** the icon of the app with this key, or undefined (the card then shows the app's emoji) */
export function appIconUrl(key: string): string | undefined {
	return appIcons[`/src/lib/assets/apps/${key}.png`];
}

/** how the apps list is shown: Cards (everything), Grid (cards side by side), List (one line each), Tiles (icons; click
one for its buttons) */
export const VIEWS = [
	{ value: 'cards', label: 'Cards' },
	{ value: 'grid', label: 'Grid' },
	{ value: 'list', label: 'List' },
	{ value: 'tiles', label: 'Tiles' }
] as const;
export type View = (typeof VIEWS)[number]['value'];

export function ago(time: number, now = Date.now()): string {
	if (!time) return 'never';
	const seconds = (now - time) / 1000;
	if (seconds < 90) return 'just now';
	if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
	if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
	return new Date(time).toLocaleDateString();
}

// the computer this runs on: Windows or Linux (both are the desktop app; `platform` says which)
export const isDesktop = (platform: Platform | ''): boolean =>
	platform === 'windows' || platform === 'linux';
const desktopName = (platform: Platform | ''): string =>
	platform === 'linux' ? 'Linux' : 'Windows';

type StatusKind =
	'otherDevice' | 'notInstalled' | 'selfUpdating' | 'update' | 'upToDate' | 'unknown';

export function appStatus(
	app: AppEntry,
	platform: Platform | ''
): { kind: StatusKind; label: string; pill: string } {
	if (!app.here)
		return {
			kind: 'otherDevice',
			label:
				platform === 'linux' && app.onlyOn
					? app.onlyOn
					: app.platforms === 'android'
						? 'Android only'
						: 'Windows only',
			pill: ''
		};
	if (!app.installed) return { kind: 'notInstalled', label: 'Not installed', pill: '' };
	if (app.selfUpdates) return { kind: 'selfUpdating', label: 'Installed', pill: 'ok' };
	if (app.updatable) return { kind: 'update', label: 'Update available', pill: 'update' };
	if (app.latest && app.version) return { kind: 'upToDate', label: 'Up to date', pill: 'ok' };
	return { kind: 'unknown', label: 'Installed', pill: 'ok' };
}

/** the tiles at the top: running apps first, then the most recently opened (from here or anywhere else: its window last
in front), then list order */
export function launcherOrder(apps: AppEntry[]): AppEntry[] {
	return apps
		.filter((app) => app.here && app.installed && app.key !== 'hub')
		.map((app, position) => ({
			app,
			position,
			running: app.running ? 1 : 0,
			last: app.last || 0
		}))
		.sort((x, y) => y.running - x.running || y.last - x.last || x.position - y.position)
		.map((entry) => entry.app);
}

const STATUS_RANK: Record<StatusKind, number> = {
	update: 1,
	upToDate: 2,
	selfUpdating: 2,
	unknown: 2,
	notInstalled: 3,
	otherDevice: 4
};

/** the list: aGoldenHub first, then the apps running right now, then apps with an update, then installed ones, then not
installed, then other-device-only; inside each group the apps you use most first, then list order. `query` (already
trimmed and lower case) keeps the apps whose name or description holds every word of it. */
export function listOrder(apps: AppEntry[], platform: Platform | '', query: string): AppEntry[] {
	const rank = (app: AppEntry): number =>
		app.key === 'hub'
			? 0
			: app.running && app.installed
				? 0.5
				: STATUS_RANK[appStatus(app, platform).kind] || 5;
	return apps
		.map((app, position) => ({
			app,
			position,
			rank: rank(app),
			use: app.use || 0
		}))
		.sort((x, y) => x.rank - y.rank || y.use - x.use || x.position - y.position)
		.map((entry) => entry.app)
		.filter(
			(app) =>
				!query ||
				query
					.split(/\s+/)
					.every((word) => `${app.name} ${app.desc || ''}`.toLowerCase().includes(word))
		);
}

/** a piece of an app's versions line */
interface VersionPart {
	text: string;
	tag: '' | 'b' | 'bad';
}
const plain = (text: string): VersionPart => ({ text, tag: '' });
const bold = (text: string): VersionPart => ({ text, tag: 'b' });
const bad = (text: string): VersionPart => ({ text, tag: 'bad' });

/** the versions line of an app's card, in pieces: plain words, bold versions, errors in red */
export function versionLine(app: AppEntry, platform: Platform | ''): VersionPart[] {
	if (!app.here)
		return [
			plain(`No ${isDesktop(platform) ? desktopName(platform) : 'Android'} version yet`),
			...(app.latest ? [plain(' · newest is '), bold(tidyVersion(app.latest))] : [])
		];
	if (app.installed)
		return [
			plain('Installed: '),
			bold(app.version ? tidyVersion(app.version) : 'version unknown'),
			...(app.selfUpdates
				? [plain(' · updates itself when you open it')]
				: app.latest
					? [plain(' · newest: '), bold(tidyVersion(app.latest))]
					: app.latestError
						? [plain(' · '), bad(app.latestError)]
						: [])
		];
	if (app.latest) return [plain('Newest: '), bold(tidyVersion(app.latest))];
	if (app.latestError) return [bad(app.latestError)];
	return app.selfUpdates ? [plain(app.installHint || '')] : [];
}

/** Windows: can this app be offered "Run as administrator" at all (installed, not this one, not a service)? */
export const adminApplies = (app: AppEntry, platform: Platform | ''): boolean =>
	platform === 'windows' && app.installed && app.key !== 'hub' && !app.service;
