<script lang="ts">
	// The top of the window: the name bar (icon, name, version, system) with Check for updates or Update to vX, and
	// under it what the last check said. In a plain browser (no host) the name bar only.
	import { NameBar, type NameBarButton } from '@agoldenhub/svelte-components';
	import type { Updater } from './updater.svelte.js';

	let {
		updater,
		appName,
		icon,
		version,
		hasHost,
		android = false
	}: {
		updater: Updater;
		/** "aGoldenNoise": the name bar shows it as a<b>Golden</b>Noise */
		appName: string;
		/** the app's icon, 24 px (an imported file) */
		icon: string;
		/** the installed version ('' in a plain browser) */
		version: string;
		/** inside the app (not a plain browser) */
		hasHost: boolean;
		/** on a phone, which pulls down to check */
		android?: boolean;
	} = $props();

	/** what follows "aGolden" in the name bar */
	const name = $derived(appName.replace(/^aGolden/, ''));
	const shown = $derived(version.replace(/\.0$/, ''));
	const button = $derived.by((): NameBarButton | null => {
		// a plain browser can't update
		if (!hasHost) return null;
		if (updater.latest)
			return {
				label: updater.texts.updateTo(updater.latest),
				gold: true,
				disabled: updater.busy,
				onclick: () => void updater.install()
			};
		// a phone pulls down to check: its button shows only while a check runs or says how it went
		if (android && updater.checkButton.resting) return null;
		return {
			label: updater.checkButton.label,
			disabled: updater.checkButton.busy || updater.busy,
			faded: updater.checkButton.faded,
			onclick: () => void updater.checkFromButton()
		};
	});
</script>

<NameBar {name} {icon} version={shown} {button} />
{#if hasHost}
	<p class="msg" role="status">{updater.message}</p>
{/if}

<style>
	.msg {
		margin: 0 0 12px;
		min-height: 1.2em;
		text-align: center;
		font-size: 0.85rem;
		color: var(--muted);
	}
</style>
