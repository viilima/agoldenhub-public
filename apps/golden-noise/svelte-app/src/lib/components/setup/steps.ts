// The screens of the start setup between the welcome and "All set": each shows one of the Settings cards, live (the
// same component as in Settings), in the order Settings shows them, Updates last.
import type { SettingsStep } from '@agoldenhub/page-parts';
import { DisplayCard, updatesTexts } from '@agoldenhub/svelte-components';
import { hasHost } from '#lib/bridge.js';
import { isFrench } from '#lib/state/index.js';
import { speakerTexts } from '#lib/components/speakers/data.js';
import { SpeakerSettings } from '#lib/components/speakers/index.js';
import UpdatesSettings from '#lib/components/UpdatesSettings.svelte';
import { texts } from '#lib/components/texts.js';

export const settingsSteps: SettingsStep[] = [
	{ title: speakerTexts.settingsHeading, component: SpeakerSettings },
	{ title: texts.display, component: DisplayCard },
	// a plain browser can't update anything
	...(hasHost() ? [{ title: updatesTexts(isFrench).heading, component: UpdatesSettings }] : [])
];
