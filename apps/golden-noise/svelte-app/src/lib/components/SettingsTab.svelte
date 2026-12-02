<script lang="ts">
	// The Settings tab: speakers and Claude, display (with the desktop app's window rows), aGoldenHub, the Danger zone
	// and updates, the start setup.
	import { DangerZone } from '@agoldenhub/page-parts';
	import { hasHost } from '#lib/bridge.js';
	import { Card, DisplayCard, SetupCard, TrayRows, trayTexts } from '@agoldenhub/svelte-components';
	import { texts as setupTexts, walkthrough } from '#lib/components/setup/index.js';
	import { HubCard } from '#lib/components/hub/index.js';
	import { SpeakerSettings } from '#lib/components/speakers/index.js';
	import UpdatesSettings from '#lib/components/UpdatesSettings.svelte';
	import { isFrench, tabs } from '#lib/state/index.js';
</script>

<div class="tab" hidden={tabs.current !== 'set'}>
	<SpeakerSettings />
	<DisplayCard>
		<TrayRows trayOpt={window.trayOpt} texts={trayTexts(isFrench)} />
	</DisplayCard>
	<HubCard />
	<Card>
		<DangerZone />
	</Card>
	{#if hasHost()}
		<UpdatesSettings />
	{/if}
	<SetupCard {walkthrough} texts={setupTexts} />
</div>
