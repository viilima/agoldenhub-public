// The screens of the start setup between the welcome and "All set": each shows one of the Settings cards, live (the same
// component as in Settings, so what it sets is what Settings shows), in the order Settings shows them, Updates last.
import { hubBarTexts, type SettingsStep } from '@agoldenhub/page-parts';
import { updatesTexts } from '@agoldenhub/svelte-components';
import { hasHost } from '#lib/bridge.js';
import { ClaudeSettings } from '#lib/components/explain/index.js';
import { AutoSaveCard } from '#lib/components/exports/index.js';
import { SaveDirCard, texts as saveDirTexts } from '#lib/components/savedir/index.js';
import { DisplayCard, HubBarSettings, UpdatesSettings } from '#lib/components/settings/index.js';
import { isFrench } from '#lib/state/index.js';
import { texts } from '#lib/texts.js';

export const settingsSteps = (): SettingsStep[] => [
	{ title: texts.claude, component: ClaudeSettings },
	{ title: texts.reports, component: AutoSaveCard },
	{ title: texts.display, component: DisplayCard },
	{ title: hubBarTexts.heading, component: HubBarSettings },
	{ title: saveDirTexts.heading, component: SaveDirCard, ready: hasHost },
	// a plain browser can't update anything
	...(hasHost() ? [{ title: updatesTexts(isFrench).heading, component: UpdatesSettings }] : [])
];
