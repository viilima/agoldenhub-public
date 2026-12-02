import { DisplayCard } from '@agoldenhub/svelte-components';
import { expect, test, vi } from 'vitest';
import { settingsSteps } from '#lib/components/setup/steps.js';
import SpeakerSettings from '#lib/components/speakers/SpeakerSettings.svelte';
import UpdatesSettings from '#lib/components/updates/UpdatesSettings.svelte';

// inside the app (a desktop host): its start setup ends with Updates
vi.hoisted(() => {
	window.HUBW = { call: () => Promise.resolve({}) };
});

test('the Settings cards, in the order Settings shows them, Updates last', () => {
	expect(settingsSteps.map((step) => step.title)).toEqual(['Speakers', 'Display', 'Updates']);
});

test('each step is the same card as in Settings', () => {
	expect(settingsSteps.map((step) => step.component)).toEqual([
		SpeakerSettings,
		DisplayCard,
		UpdatesSettings
	]);
});

test('every step is a card of its own, and none waits for anything', () => {
	for (const step of settingsSteps) {
		expect(step.boxed).toBeFalsy();
		expect(step.ready).toBeUndefined();
	}
});

test('a plain browser can update nothing: no Updates step', async () => {
	delete window.HUBW;
	vi.resetModules();
	const { settingsSteps: inBrowser } = await import('#lib/components/setup/steps.js');
	expect(inBrowser.map((step) => step.title)).toEqual(['Speakers', 'Display']);
});
