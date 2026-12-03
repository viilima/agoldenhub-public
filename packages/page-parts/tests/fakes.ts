import type { Component } from 'svelte';
import type { SettingsStep } from '../src/setup/walkthrough.svelte.js';

/** a Settings card for a test: the setup only shows it */
const card = (() => undefined) as unknown as Component<{ heading?: boolean }>;

/** three made-up Settings groups; `ready` says whether the second has something to show */
export function steps(ready: () => boolean): SettingsStep[] {
	return [
		{ title: 'One', component: card },
		{ title: 'Two', component: card, ready },
		{ title: 'Three', component: card }
	];
}
