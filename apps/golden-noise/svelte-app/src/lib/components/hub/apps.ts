// The other aGolden apps the card and the bar show: aGoldenHub's catalog.json (the app list it installs from), read at
// build time and checked like anything from outside. aGoldenHub itself and this app are left out.
import { asString, isRecord } from '@agoldenhub/types';
import catalog from '@agoldenhub/app-store-svelte-app/catalog.json';

export interface OtherApp {
	readonly icon: string;
	readonly title: string;
	readonly line: string;
}

/** this app's and the hub's keys in the catalog */
const LEFT_OUT = new Set(['agoldennoise', 'hub']);

export function otherApps(raw: unknown): OtherApp[] {
	if (!Array.isArray(raw)) return [];
	return raw.flatMap((entry) => {
		if (!isRecord(entry) || LEFT_OUT.has(asString(entry.key))) return [];
		const title = asString(entry.name);
		return title ? [{ icon: asString(entry.icon), title, line: asString(entry.desc) }] : [];
	});
}

export const OTHER_APPS: readonly OtherApp[] = otherApps(catalog);

/** aGoldenHub's page, opened outside the app (the desktop app and Android send web links to the browser) */
export const HUB_URL = 'https://github.com/SirGoldenTaco/agoldenhub-public';

export function openHub(): void {
	window.open(HUB_URL, '_blank', 'noopener');
}
