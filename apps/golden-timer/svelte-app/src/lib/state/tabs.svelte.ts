// Which page of the app is showing. Kept as `ff.tab` (JSON, as the earlier aGoldenTimer wrote it), so the app opens
// where it was left.
import { readJson, writeJson } from '@agoldenhub/page';

export const TAB_KEY = 'ff.tab';
export const TABS = ['flip', 'timers', 'set'] as const;
export type TabName = (typeof TABS)[number];

/** a saved tab, or the coin page when there is none (or it is no tab) */
export function parseTab(saved: unknown): TabName {
	return TABS.find((tab) => tab === saved) ?? 'flip';
}

class Tabs {
	current = $state<TabName>(parseTab(readJson(TAB_KEY)));

	show(tab: TabName): void {
		this.current = tab;
		writeJson(TAB_KEY, tab);
	}
}

export const tabs = new Tabs();
