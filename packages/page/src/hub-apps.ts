// The other aGolden apps a page's aGoldenHub card and bar show, from aGoldenHub's catalog.json (the app list it
// installs from; each page imports it at build time and passes it in, checked like anything from outside), and
// aGoldenHub's own page.
import { asString, isRecord } from '@agoldenhub/types';

/** one of the other apps: what the card and the bar show of it */
export interface OtherApp {
	readonly icon: string;
	readonly title: string;
	readonly line: string;
}

/** aGoldenHub's page, opened outside the app (the desktop apps and Android send web links to the browser) */
export const HUB_URL = 'https://github.com/SirGoldenTaco/agoldenhub-public';

export function openHub(): void {
	window.open(HUB_URL, '_blank', 'noopener');
}

/** the catalog's apps with a name, minus the ones whose `key` is in `leaveOut` (the hub, the page's own app) */
export function otherApps(raw: unknown, leaveOut: readonly string[]): OtherApp[] {
	if (!Array.isArray(raw)) return [];
	return raw.flatMap((entry) => {
		if (!isRecord(entry) || leaveOut.includes(asString(entry.key))) return [];
		const title = asString(entry.name);
		return title ? [{ icon: asString(entry.icon), title, line: asString(entry.desc) }] : [];
	});
}
