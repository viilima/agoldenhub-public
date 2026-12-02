import { fileVersions, runningKeys } from './procs.js';
import { notifyApps } from './events.js';
import { refreshPage } from './page.js';
import { app } from 'electron';
import {
	DEFAULT_ROOT,
	fileSig,
	findExeAnywhere,
	installRoot,
	invalidateScan
} from './locations.js';
import { D } from './settings.js';
import { CHECK_EVERY, fetchLatest, latestBusy } from './github.js';
import { adminCan, APPS, installable } from './catalog.js';
import { LNX, state } from '../base/index.js';
import type { App, AppStatus, Latest, Status } from '../base/index.js';
import { exeKeys, lastUsed, useScore } from './usage.js';
import { tidyVersion } from '@agoldenhub/types';
import { needsUpdate } from './updatable.js';
let statusBusy: Promise<Status> | null = null,
	statusFreshBusy: Promise<Status> | null = null,
	staleAskedAt = 0;
function status(fresh?: boolean): Promise<Status> {
	if (fresh)
		return (
			statusFreshBusy ||
			(statusFreshBusy = statusNow(true).finally(() => {
				statusFreshBusy = null;
			}))
		);
	return (
		statusFreshBusy ||
		statusBusy ||
		(statusBusy = statusNow(false).finally(() => {
			statusBusy = null;
		}))
	);
}
/** what statusNow() gathered about one app on this computer */
interface Seen {
	/** path -> the version stamped in that file (Windows) */
	vers: Record<string, string>;
	/** the found AppImage's size:time (Linux) */
	sig: string;
	last: number;
	running: boolean;
}

/** the installed copy's version ('' when it can't be told), for the app found at `p` */
function installedVersion(a: App, p: string, seen: Seen, L: Latest): string {
	if (!p) return '';
	const iv = D.installedVer[a.key];
	if (a.key === 'hub') return app.getVersion();
	// Linux: an AppImage has no version inside it. The one aGoldenHub put there counts while the file is unchanged; an app
	// that updated itself since then is the newest when it's exactly the size of the newest release's file, else "unknown".
	if (LNX)
		return iv && iv.path === p && iv.sig === seen.sig
			? iv.version
			: L.size && seen.sig && Number(seen.sig.split(':')[0]) === L.size
				? (L.version ?? '')
				: '';
	const stamped = seen.vers[p] || '';
	if (stamped && !/^0(\.0)*$/.test(stamped)) return stamped;
	return iv?.path === p ? iv.version : '';
}

/** one app as the page and the tray menu see it */
function appEntry(a: App, p: string, seen: Seen): AppStatus {
	const L: Latest = D.latest[a.key] || {};
	const entry: Omit<AppStatus, 'updatable'> = {
		key: a.key,
		name: a.name,
		icon: a.icon,
		desc: a.desc,
		repo: a.repo,
		platforms: a.win && a.android ? 'both' : a.win ? 'windows' : 'android',
		onlyOn: a.on.length ? `${a.on.join(' and ')} only` : '',
		here: !!a.win,
		installed: !!p,
		path: p,
		version: tidyVersion(installedVersion(a, p, seen, L)),
		latest: a.source === 'self' ? '' : L.version || '',
		latestError: L.error || '',
		selfUpdates: a.source === 'self',
		installUrl: a.installUrl || '',
		installHint: a.installHint || '',
		fixedPlace: !!(a.win && a.win.service) || a.key === 'hub',
		service: !!(a.win && a.win.service),
		use: useScore(a.key),
		last: seen.last,
		running: seen.running,
		admin: !LNX && !!(D.admin && D.admin[a.key]) && adminCan(a.key).length > 0,
		adminCan: LNX ? [] : adminCan(a.key)
	};
	return { ...entry, updatable: needsUpdate(entry) };
}

async function statusNow(fresh: boolean): Promise<Status> {
	// also when an app was just added to the list and GitHub hasn't been asked about it yet (otherwise it shows no Install button)
	if (fresh) invalidateScan(); // Check for updates also looks in Desktop / Downloads / Documents again
	// "Check for updates" waits for GitHub. Any other look shows what's on this PC right away; if GitHub's answers are
	// old they're asked for in the background and the page is told when they're in (it used to wait up to 15 s for them).
	const stale =
		Date.now() - D.checkedAt > CHECK_EVERY ||
		APPS.some((a) => a.source !== 'self' && !D.latest[a.key]);
	let gitHub: Promise<void> | null = null;
	if (fresh) gitHub = fetchLatest();
	else if (D.notify && stale && !latestBusy && Date.now() - staleAskedAt > 60000) {
		staleAskedAt = Date.now();
		fetchLatest()
			.then(() => {
				void refreshPage();
			})
			.catch(() => {});
	}
	const running = runningKeys();
	const found: Record<string, string> = {};
	await Promise.all(
		installable().map(async (a) => {
			found[a.key] = await findExeAnywhere(a);
		})
	);
	const sigs: Record<string, string> = {},
		last: Record<string, number> = {};
	const [vers, runList] = await Promise.all([
		// an AppImage has no version stamped in it (the one aGoldenHub installed is used): nothing to read on Linux
		LNX
			? Promise.resolve<Record<string, string>>({})
			: fileVersions(Object.values(found).filter(Boolean)),
		running,
		gitHub,
		exeKeys(found),
		// Linux: each found AppImage's size and time (an AppImage has no version inside it, see below)
		...(LNX
			? Object.entries(found).map(async ([key, p]) => {
					if (p && key !== 'hub') sigs[key] = await fileSig(p);
				})
			: []),
		...APPS.filter((a) => a.win && a.key !== 'hub').map(async (a) => {
			last[a.key] = Math.round(await lastUsed(a));
		})
	]);
	const run = new Set(runList);
	const apps = APPS.map((a) =>
		appEntry(a, a.win ? (found[a.key] ?? '') : '', {
			vers,
			sig: sigs[a.key] ?? '',
			last: last[a.key] ?? 0,
			running: run.has(a.key)
		})
	);
	state.lastApps = apps;
	notifyApps();
	return {
		platform: LNX ? 'linux' : 'windows',
		menu: !!D.menu,
		installDir: LNX ? '' : await installRoot(),
		installCustom: !!D.installDir,
		installDefault: DEFAULT_ROOT(),
		version: app.getVersion(),
		hasToken: !!state.token,
		notify: D.notify,
		useTrack: D.useTrack,
		shortcut: D.shortcut,
		startup: D.startup,
		checkedAt: D.checkedAt,
		apps
	};
}

export { status };
