<script lang="ts">
	// The Settings tab: speakers and Claude, display (with the desktop app's window rows), aGoldenHub, the Danger zone
	// and updates, the start setup.
	import { findDangerBridge } from '@agoldenhub/page';
	import { hasHost } from '#lib/bridge.js';
	import {
		Card,
		DangerZone,
		DisplayCard,
		HubCard,
		hubTexts,
		SetupCard,
		TrayRows,
		dangerTexts,
		trayTexts
	} from '@agoldenhub/svelte-components';
	import { texts as setupTexts, walkthrough } from '#lib/components/setup/index.js';
	import { OTHER_APPS } from '#lib/components/hub/index.js';
	import { SpeakerSettings } from '#lib/components/speakers/index.js';
	import { UpdatesSettings } from '#lib/components/updates/index.js';
	import { isFrench, tabs } from '#lib/state/index.js';

	// both hosts put their bridge on window before the page's scripts run
	const dangerBridge = findDangerBridge(window);
	const dangerWords = dangerTexts(isFrench);
</script>

<div class="tab" hidden={tabs.current !== 'set'}>
	<SpeakerSettings />
	<DisplayCard>
		<TrayRows trayOpt={window.trayOpt} texts={trayTexts(isFrench)} />
	</DisplayCard>
	<HubCard apps={OTHER_APPS} texts={hubTexts(isFrench)} />
	<Card>
		<DangerZone bridge={dangerBridge} texts={dangerWords} />
	</Card>
	{#if hasHost()}
		<UpdatesSettings />
	{/if}
	<SetupCard {walkthrough} texts={setupTexts} />
</div>
