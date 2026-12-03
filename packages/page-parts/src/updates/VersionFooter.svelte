<script lang="ts">
	// The line at the bottom of the page: the version (on a phone, how to check for updates); "Preview" in a browser.
	import type { Updater } from './updater.svelte.js';

	let {
		updater,
		version,
		hasHost,
		android = false
	}: {
		updater: Updater;
		/** the installed version ('' in a plain browser) */
		version: string;
		/** inside the app (not a plain browser) */
		hasHost: boolean;
		/** on a phone, which pulls down to check */
		android?: boolean;
	} = $props();

	const shown = $derived(version.replace(/\.0$/, ''));
	const words = $derived(
		!hasHost
			? updater.texts.footerWeb
			: !shown
				? ''
				: android
					? updater.texts.footerAndroid(shown)
					: updater.texts.footer(shown)
	);
</script>

<footer>{words}</footer>

<style>
	footer {
		text-align: center;
		font-size: 0.8rem;
		color: var(--muted);
		padding: 16px 0 8px;
	}
</style>
