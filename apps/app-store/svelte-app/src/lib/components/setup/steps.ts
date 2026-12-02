// The screens of the start setup between the welcome and "All set": each shows one of the Settings cards, live (the same
// component as in Settings, so what it sets is what Settings shows), in the order Settings shows them, Updates last.
import { hub } from '#lib/state/index.js';
import ClaudeCard from '../ClaudeCard.svelte';
import DisplayCard from '../DisplayCard.svelte';
import GeneralSettings from '../GeneralSettings.svelte';
import UpdatesCard from '../UpdatesCard.svelte';
import { updatesHeading } from '../updatesHeading.js';
import { type SettingsStep, setupTexts as texts } from '@agoldenhub/page-parts';

export const settingsSteps: SettingsStep[] = [
	{
		title: texts.general,
		component: GeneralSettings,
		boxed: true,
		ready: () => hub.hasList
	},
	{ title: 'Claude', component: ClaudeCard },
	{ title: 'Display', component: DisplayCard },
	{ title: updatesHeading, component: UpdatesCard }
];
