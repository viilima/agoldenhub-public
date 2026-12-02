<script lang="ts">
	// The Settings tab: one card per group, in the order the start setup goes through them, then the start setup itself,
	// aGoldenHub, the Danger zone and Updates. The host's rows show only when it offers them.
	import { DangerZone, SetupCard } from '@agoldenhub/page-parts';
	import { HistorySettings } from '#lib/components/history/index.js';
	import { SavingCard, SearchSettings } from '#lib/components/options/index.js';
	import { walkthrough } from '#lib/components/setup/index.js';
	import { UpdatesSettings } from '#lib/components/updates/index.js';
	import { hasHost } from '#lib/bridge.js';
	import DisplayCard from './DisplayCard.svelte';
	import HubBarSettings from './HubBarSettings.svelte';
	import WindowCard from './WindowCard.svelte';
	import { hasWindowOptions } from './window.js';
</script>

<div class="settings">
	<SearchSettings />
	<SavingCard />
	<HistorySettings />
	{#if hasWindowOptions()}
		<WindowCard />
	{/if}
	<DisplayCard />
	<SetupCard {walkthrough} />
	<HubBarSettings />
	<DangerZone />
	{#if hasHost()}
		<UpdatesSettings />
	{/if}
</div>

<style>
	.settings {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
</style>
