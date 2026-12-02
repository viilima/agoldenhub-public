// The screens of the start setup between the welcome and "All set": each shows one of the Settings cards, live (the
// same component as in Settings), in the order Settings shows them, Updates last.
import { DisplayCard, type SetupStep, updatesTexts } from '@agoldenhub/svelte-components';
import { isFrench } from '#lib/state/index.js';
import { texts as speakerTexts } from '#lib/components/speakers/texts.js';
import SpeakerSettings from '#lib/components/speakers/SpeakerSettings.svelte';
import UpdatesSettings from '#lib/components/updates/UpdatesSettings.svelte';
import { texts } from '#lib/components/texts.js';

export const settingsSteps: SetupStep[] = [
	{ title: speakerTexts.settingsHeading, component: SpeakerSettings },
	{ title: texts.display, component: DisplayCard },
	{ title: updatesTexts(isFrench).heading, component: UpdatesSettings }
];
