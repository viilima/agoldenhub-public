// The screens of the start setup between the welcome and "All set": each shows one of the Settings cards, live (the same
// component as in Settings, so what it sets is what Settings shows), in the order Settings shows them.
import { hubBarTexts, type SettingsStep } from '@agoldenhub/page-parts';
import { updatesTexts } from '@agoldenhub/svelte-components';
import { hasHost } from '#lib/bridge.js';
import { HistorySettings, historyTexts } from '#lib/components/history/index.js';
import { optionTexts, SavingCard, SearchSettings } from '#lib/components/options/index.js';
import {
	DisplayCard,
	hasWindowOptions,
	HubBarSettings,
	settingsTexts,
	WindowCard
} from '#lib/components/settings/index.js';
import { UpdatesSettings } from '#lib/components/updates/index.js';
import { isFrench } from '#lib/state/index.js';

export const settingsSteps = (): SettingsStep[] => [
	{ title: optionTexts.whereHeading, component: SearchSettings },
	{ title: optionTexts.savingHeading, component: SavingCard },
	{ title: historyTexts.heading, component: HistorySettings },
	{ title: settingsTexts.window, component: WindowCard, ready: hasWindowOptions },
	{ title: settingsTexts.display, component: DisplayCard },
	{ title: hubBarTexts.heading, component: HubBarSettings },
	// a plain browser can't update anything
	...(hasHost() ? [{ title: updatesTexts(isFrench).heading, component: UpdatesSettings }] : [])
];
