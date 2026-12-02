<script lang="ts">
	// The Settings tab: speakers and Claude, display, the Danger zone and updates, the start setup.
	import { findDangerBridge } from '@agoldenhub/page';
	import { hasHost } from '#lib/bridge.js';
	import {
		DangerZone,
		DisplayCard,
		SetupCard,
		dangerTexts,
		Card
	} from '@agoldenhub/svelte-components';
	import { texts as setupTexts, walkthrough } from '#lib/components/setup/index.js';
	import { SpeakerSettings } from '#lib/components/speakers/index.js';
	import { UpdatesSettings } from '#lib/components/updates/index.js';
	import { isFrench, tabs } from '#lib/state/index.js';

	// both hosts put their bridge on window before the page's scripts run
	const dangerBridge = findDangerBridge(window);
	const dangerWords = dangerTexts(isFrench);
</script>

<div class="tab" hidden={tabs.current !== 'set'}>
	<SpeakerSettings />
	<DisplayCard />
	<Card>
		<DangerZone bridge={dangerBridge} texts={dangerWords} />
	</Card>
	{#if hasHost()}
		<UpdatesSettings />
	{/if}
	<SetupCard {walkthrough} texts={setupTexts} />
</div>

<style>
	.tab {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
</style>
