// Steps for the start-setup tests: three cards, the first one waiting for an answer the way an app's own rows do.
import type { SetupStep } from '../src/walkthrough.svelte.js';
import StepCard from './fixtures/StepCard.svelte';

class Answer {
	came = $state(false);
}
/** whether the first step has its answer */
export const answer = new Answer();

export const STEPS: SetupStep[] = [
	{ title: 'General', component: StepCard, ready: () => answer.came },
	{ title: 'Claude', component: StepCard },
	{ title: 'Display', component: StepCard }
];
