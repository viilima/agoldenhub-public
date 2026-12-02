<script lang="ts">
	// The Settings tab: speakers and Claude, display (with the desktop app's window rows), aGoldenHub, the Danger zone
	// and updates, the start setup.
	import { DangerZone, HubBarCard, SetupCard, TrayRows } from '@agoldenhub/page-parts';
	import { hasHost } from '#lib/bridge.js';
	import { Card, DisplayCard } from '@agoldenhub/svelte-components';
	import { walkthrough } from '#lib/components/setup/index.js';
	import { SpeakerSettings } from '#lib/components/speakers/index.js';
	import UpdatesSettings from '#lib/components/UpdatesSettings.svelte';
	import { hubBar, tabs } from '#lib/state/index.js';
</script>

<div class="tab" hidden={tabs.current !== 'set'}>
	<SpeakerSettings />
	<DisplayCard>
		<TrayRows />
	</DisplayCard>
	<HubBarCard bar={hubBar} />
	<Card>
		<DangerZone />
	</Card>
	{#if hasHost()}
		<UpdatesSettings />
	{/if}
	<SetupCard {walkthrough} />
</div>
