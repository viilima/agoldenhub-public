// The screens of the start setup between the welcome and "All set": each shows one of the Settings cards, live (the same
// component as in Settings, so what it sets is what Settings shows), in the order Settings shows them.
import { hubTexts, type SetupStep } from '@agoldenhub/svelte-components';
import { isFrench } from '#lib/texts.js';
import {
	DisplayCard,
	hasWindowOptions,
	HubBarSettings,
	LogCard,
	RandomCard,
	TimesUpCard,
	WhileRunningCard,
	WindowCard
} from '#lib/components/settings/index.js';
import { texts } from '#lib/components/settings/texts.js';

export const settingsSteps: SetupStep[] = [
	{ title: texts.randomCard, component: RandomCard },
	{ title: texts.timesUpCard, component: TimesUpCard },
	{ title: texts.runningCard, component: WhileRunningCard },
	{ title: texts.logCard, component: LogCard },
	{ title: texts.windowCard, component: WindowCard, ready: hasWindowOptions },
	{ title: texts.displayCard, component: DisplayCard },
	{ title: hubTexts(isFrench).heading, component: HubBarSettings }
];
