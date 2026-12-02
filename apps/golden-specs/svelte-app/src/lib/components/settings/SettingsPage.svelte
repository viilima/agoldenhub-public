<script lang="ts">
	// The Settings tab: one card per group, in the order the start setup goes through them, then the start setup itself,
	// aGoldenHub, the danger zone and updates (only inside the app).
	import { DangerZone, SetupCard } from '@agoldenhub/page-parts';
	import { hasHost } from '#lib/bridge.js';
	import { walkthrough } from '#lib/components/setup/index.js';
	import DisplayCard from './DisplayCard.svelte';
	import HubBarSettings from './HubBarSettings.svelte';
	import UpdatesSettings from './UpdatesSettings.svelte';
</script>

<div class="settings">
	<DisplayCard />
	<SetupCard {walkthrough} />
	<HubBarSettings />
	<DangerZone />
	{#if hasHost()}<UpdatesSettings />{/if}
</div>

<style>
	.settings {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
</style>
