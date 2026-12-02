<script lang="ts">
	// The Settings tab: the language, speakers and Claude, display (with the desktop app's window rows), aGoldenHub, the Danger zone
	// and updates, the start setup.
	import { findDangerBridge } from '@agoldenhub/page';
	import { hasHost } from '#lib/bridge.js';
	import {
		Card,
		DangerZone,
		DisplayCard,
		LanguageCard,
		SetupCard,
		TrayRows,
		dangerTexts,
		trayTexts
	} from '@agoldenhub/svelte-components';
	import { texts as setupTexts, walkthrough } from '#lib/components/setup/index.js';
	import { HubCard } from '#lib/components/hub/index.js';
	import { SpeakerSettings } from '#lib/components/speakers/index.js';
	import { UpdatesSettings } from '#lib/components/updates/index.js';
	import { tabs } from '#lib/state/index.js';

	// both hosts put their bridge on window before the page's scripts run
	const dangerBridge = findDangerBridge(window);
	const dangerWords = dangerTexts();
</script>

<div class="tab" hidden={tabs.current !== 'set'}>
	<LanguageCard />
	<SpeakerSettings />
	<DisplayCard>
		<TrayRows trayOpt={window.trayOpt} texts={trayTexts()} />
	</DisplayCard>
	<HubCard />
	<Card>
		<DangerZone bridge={dangerBridge} texts={dangerWords} />
	</Card>
	{#if hasHost()}
		<UpdatesSettings />
	{/if}
	<SetupCard {walkthrough} texts={setupTexts} />
</div>
