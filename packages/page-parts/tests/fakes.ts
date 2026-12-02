import type { Component } from 'svelte';
import { type AndroidHost, type DesktopHost, type HostBridge, hostBridge } from '@agoldenhub/page';
import type { SettingsStep } from '../src/setup/walkthrough.svelte.js';
import { SelfUpdates, type UpdateHost } from '../src/updates/selfUpdates.svelte.js';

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

/** what every call says in a plain browser (the page's own sentence) */
export const NO_HOST = 'Open this inside the aGoldenNoise app.';

/** the hosts a test puts in place (none: a plain browser), and what they say about themselves */
export interface FakeHosts {
	desktop?: DesktopHost | undefined;
	android?: AndroidHost | undefined;
	info: UpdateHost;
}

/** aGoldenNoise's updater, calling through the shared host bridge to whatever host `hosts` holds at each call */
export function updaterOn(hosts: FakeHosts): {
	updater: SelfUpdates;
	onCallDone: HostBridge['onCallDone'];
} {
	const { call, onCallDone } = hostBridge({
		desktop: () => hosts.desktop,
		android: () => hosts.android,
		noHost: NO_HOST
	});
	const updater = new SelfUpdates({ appName: 'aGoldenNoise', call, host: () => hosts.info });
	return { updater, onCallDone };
}
