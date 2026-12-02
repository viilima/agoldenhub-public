<script lang="ts">
	// The Settings tab: Claude, saved reports, Display, then the start setup, aGoldenHub, the danger zone, where files are saved
	// (just above Updates, as released) and updates; one card per group, in the order the start setup goes through them, then the start setup itself,
	// aGoldenHub, the danger zone and updates (only inside the app).
	import { DangerZone, SetupCard } from '@agoldenhub/page-parts';
	import { hasHost } from '#lib/bridge.js';
	import { ClaudeSettings } from '#lib/components/explain/index.js';
	import { AutoSaveCard } from '#lib/components/exports/index.js';
	import { SaveDirCard } from '#lib/components/savedir/index.js';
	import { walkthrough } from '#lib/components/setup/index.js';
	import DisplayCard from './DisplayCard.svelte';
	import HubBarSettings from './HubBarSettings.svelte';
	import UpdatesSettings from './UpdatesSettings.svelte';
</script>

<div class="settings">
	<ClaudeSettings />
	<AutoSaveCard />
	<DisplayCard />
	<SetupCard {walkthrough} />
	<HubBarSettings />
	<DangerZone />
	<SaveDirCard />
	{#if hasHost()}<UpdatesSettings />{/if}
</div>

<style>
	.settings {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
</style>
