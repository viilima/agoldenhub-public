<script lang="ts">
	// The Settings tab: one card per group, in the order the start setup goes through them, then the start setup itself,
	// aGoldenHub and the danger zone. The host's rows show only when it offers them (each card says which).
	import { DangerZone, SetupCard } from '@agoldenhub/page-parts';
	import { walkthrough } from '#lib/components/setup/index.js';
	import DisplayCard from './DisplayCard.svelte';
	import HubBarSettings from './HubBarSettings.svelte';
	import LogCard from './LogCard.svelte';
	import RandomCard from './RandomCard.svelte';
	import TimesUpCard from './TimesUpCard.svelte';
	import WhileRunningCard from './WhileRunningCard.svelte';
	import WindowCard from './WindowCard.svelte';
	import { hasWindowOptions } from './window.js';
</script>

<div class="settings">
	<RandomCard />
	<TimesUpCard />
	<WhileRunningCard />
	<LogCard />
	{#if hasWindowOptions()}
		<WindowCard />
	{/if}
	<DisplayCard />
	<SetupCard {walkthrough} />
	<HubBarSettings />
	<DangerZone />
</div>

<style>
	.settings {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
</style>
