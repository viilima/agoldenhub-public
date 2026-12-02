// The list of apps and everything the Apps tab (and the app rows of Settings) shows about it.
import { read, write } from '@agoldenhub/page';
import { tidyVersion } from '@agoldenhub/types';
import {
	type AppEntry,
	emptyHubInfo,
	type HubInfo,
	type InstallProgress
} from '#lib/contract/index.js';
import type { MdBlock } from '#lib/claude/api.js';
import {
	VIEWS,
	type View,
	ago,
	appStatus,
	launcherOrder,
	listOrder
} from '#lib/components/hub/model.js';

const VIEW_KEY = 'hub.view';
function readView(): View {
	const saved = read(VIEW_KEY);
	return VIEWS.find((view) => view.value === saved)?.value ?? 'cards';
}

/** what the "✨ What's new" part of an app's card says */
export type WhatsNewContent =
	| { kind: 'nokey' }
	| { kind: 'reading' }
	| { kind: 'none' }
	| { kind: 'answer'; version: string; blocks: MdBlock[] }
	| { kind: 'error'; message: string };
export type WhatsNew = WhatsNewContent & {
	/** added at the end of the card (the next list from the app puts it in its place) */
	atEnd: boolean;
};

class HubStore {
	/** the last answer to "status", as it came (its apps are kept, and changed, in `apps`) */
	status = $state.raw<HubInfo>(emptyHubInfo());
	apps = $state<AppEntry[]>([]);
	/** why the last "status" failed; null when it didn't */
	error = $state<string | null>(null);

	/** has a list arrived at least once? Until then: "Loading…", and no view buttons or setting rows */
	hasList = $state(false);
	/** the time "Last checked … ago" is counted from; moved on regularly by start.js */
	now = $state(Date.now());

	view = $state<View>(readView());
	/** Tiles view: the key of the app opened as a pop-up */
	openTile = $state('');
	/** what the search box holds */
	search = $state('');

	/** key -> { pct, text } while installing or uninstalling */
	progress = $state<Record<string, InstallProgress | undefined>>({});
	/** key -> true while installing */
	installing = $state<Record<string, boolean | undefined>>({});
	/** key -> true from pressing Open until its program runs */
	starting = $state<Record<string, boolean | undefined>>({});
	/** key -> what the "✨ What's new" part of its card says */
	whatsNew = $state<Record<string, WhatsNew | undefined>>({});
	/** "key:action" -> { label? }: a pressed button, greyed out (with other words on it) until its action is done */
	pressed = $state<Record<string, { label?: string } | undefined>>({});
	/** key -> what the card's "Run as administrator" switch shows while it differs from what is set (asking, saving) */
	adminSwitch = $state<Record<string, boolean | undefined>>({});

	/** what the list is filtered by */
	query = $derived(this.search.trim().toLowerCase());
	launcherApps = $derived(launcherOrder(this.apps));
	listedApps = $derived(listOrder(this.apps, this.status.platform, this.query));
	updatable = $derived(
		this.apps.filter((app) => appStatus(app, this.status.platform).kind === 'update')
	);
	/** nothing asked of GitHub yet (first start, background checks off): one line says how to see what can be installed */
	nothingAsked = $derived(
		!!this.apps.length &&
			!this.status.checkedAt &&
			!this.apps.some((app) => app.latest || app.latestError)
	);

	/** "Last checked 5 min ago.", or "" before the first check */
	checkedText = $derived.by(() => {
		// the clock is passed in, so the line follows it
		return this.status.checkedAt ? `Last checked ${ago(this.status.checkedAt, this.now)}.` : '';
	});

	#tidy = $derived(tidyVersion(this.status.version || ''));
	#isNumber = $derived(/^\d+(\.\d+)+$/.test(this.#tidy));
	#phoneNote = $derived(this.status.platform === 'android' ? 'pull down to check for updates' : '');
	/** "1.2", or "" while there is none (or it is not a number) */
	version = $derived(this.#isNumber ? this.#tidy.replace(/\.0$/, '') : '');
	/** the line under the name bar: what else there is to say (a phone: how to check), or all of it when there is no version */
	versionLine = $derived(
		this.#isNumber
			? this.#phoneNote.charAt(0).toUpperCase() + this.#phoneNote.slice(1)
			: `aGoldenHub ${this.#tidy}${this.#phoneNote ? ` · ${this.#phoneNote}` : ''}`
	);

	find(key: string): AppEntry | undefined {
		return this.apps.find((app) => app.key === key);
	}

	/** a new answer to "status" */
	receive(info: HubInfo): void {
		this.status = info;
		this.apps = info.apps;
		this.hasList = true;
		if (this.openTile && !this.find(this.openTile)) this.openTile = '';
		// a "✨ What's new" that was added at the end of its card moves to its place above the buttons
		for (const entry of Object.values(this.whatsNew)) if (entry) entry.atEnd = false;
	}

	setView(view: View): void {
		this.view = view;
		this.openTile = '';
		write(VIEW_KEY, view);
	}

	showTile(key: string): void {
		this.openTile = key;
	}

	closeTile(): void {
		this.openTile = '';
	}
}

export const hub = new HubStore();
