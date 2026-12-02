<script lang="ts">
	// The top of the window: the app's name and version, and what the last update check said (with Update to vX). In
	// a plain browser (no host) only the name.
	import { isFrench } from '@agoldenhub/page';
	import { Button, updatesTexts } from '@agoldenhub/svelte-components';
	import { updateLineTexts } from './texts.js';
	import type { Updater } from './updater.svelte.js';

	let {
		updater,
		appName,
		version,
		hasHost
	}: {
		updater: Updater;
		/** "aGoldenNoise": shown as a<b>Golden</b>Noise */
		appName: string;
		/** the installed version ('' in a plain browser) */
		version: string;
		/** inside the app (not a plain browser) */
		hasHost: boolean;
	} = $props();
	const words = updatesTexts(isFrench);
	const texts = $derived(updateLineTexts(appName));
	/** the name around its gold "Golden" */
	const name = $derived(
		appName.startsWith('aGolden') ? ['a', 'Golden', appName.slice(7)] : [appName, '', '']
	);
</script>

<header>
	<h1>
		{name[0]}{#if name[1]}<b>{name[1]}</b>{/if}{name[2]}
	</h1>
	{#if version}<span class="v">v{version.replace(/\.0$/, '')}</span>{/if}
	<span class="gap"></span>
	{#if hasHost}
		<span class="msg" role="status">{updater.message}</span>
		{#if updater.latest}
			<Button
				variant="gold"
				size="small"
				disabled={updater.busy}
				onclick={() => void updater.install()}
			>
				{texts.updateTo(updater.latest)}
			</Button>
		{:else}
			<Button size="small" disabled={updater.busy} onclick={() => void updater.check()}>
				{words.check}
			</Button>
		{/if}
	{/if}
</header>

<style>
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		margin-bottom: 12px;
	}
	h1 {
		margin: 0;
		font-size: 1.4rem;
		font-weight: 700;
	}
	h1 b {
		color: var(--gold);
	}
	.v {
		color: var(--muted);
		font-size: 0.85rem;
	}
	.gap {
		flex: 1;
	}
	.msg {
		font-size: 0.85rem;
		color: var(--muted);
	}
</style>
