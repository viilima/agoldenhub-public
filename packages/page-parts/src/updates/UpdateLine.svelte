<script lang="ts">
	// The top of the window: the app's name and version, and what the last update check said (with Update to vX).
	import { isFrench } from '@agoldenhub/page';
	import { Button, updatesTexts } from '@agoldenhub/svelte-components';
	import type { SelfUpdates } from './selfUpdates.svelte.js';

	/** `updater`: the page's SelfUpdates (its app name, the host's version and system, the line's state) */
	let { updater }: { updater: SelfUpdates } = $props();
	const words = updatesTexts(isFrench);
	/** an aGolden name has "Golden" in gold: aGoldenNoise → a, Golden, Noise */
	const GOLD = 'Golden';
	const name = $derived(
		updater.appName.startsWith(`a${GOLD}`)
			? { lead: 'a', gold: GOLD, rest: updater.appName.slice(GOLD.length + 1) }
			: { lead: updater.appName, gold: '', rest: '' }
	);
</script>

<header>
	<h1>
		{name.lead}{#if name.gold}<b>{name.gold}</b>{/if}{name.rest}
	</h1>
	{#if updater.host.version}<span class="v">v{updater.host.version.replace(/\.0$/, '')}</span>{/if}
	<span class="gap"></span>
	{#if updater.host.platform !== 'web'}
		<span class="msg" role="status">{updater.message}</span>
		{#if updater.latest}
			<Button
				variant="gold"
				size="small"
				disabled={updater.busy}
				onclick={() => void updater.install()}
			>
				{updater.texts.updateTo(updater.latest)}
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
