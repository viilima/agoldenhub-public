<script lang="ts">
	// The top of the window: the app's name and version, and what the last update check said (with Update to vX).
	import { Button, updatesTexts } from '@agoldenhub/svelte-components';
	import { hostInfo, isFrench } from '#lib/state/index.js';
	import { check, install } from './actions.js';
	import { texts } from './texts.js';
	import { updateLine } from './updates.svelte.js';

	const words = updatesTexts(isFrench);
</script>

<header>
	<h1>a<b>Golden</b>Noise</h1>
	{#if hostInfo.version}<span class="v">v{hostInfo.version.replace(/\.0$/, '')}</span>{/if}
	<span class="gap"></span>
	{#if hostInfo.platform !== 'web'}
		<span class="msg" role="status">{updateLine.message}</span>
		{#if updateLine.latest}
			<Button variant="gold" size="small" disabled={updateLine.busy} onclick={() => void install()}>
				{texts.updateTo(updateLine.latest)}
			</Button>
		{:else}
			<Button size="small" disabled={updateLine.busy} onclick={() => void check()}>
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
