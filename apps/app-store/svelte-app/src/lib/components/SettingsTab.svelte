<script lang="ts">
	import { findDangerBridge } from '@agoldenhub/page';
	import {
		Card,
		DangerZone,
		LanguageCard,
		SetupCard,
		dangerTexts
	} from '@agoldenhub/svelte-components';
	import { texts, walkthrough } from '#lib/components/setup/index.js';
	import { tabs } from '#lib/state/index.js';
	import ClaudeCard from './ClaudeCard.svelte';
	import DisplayCard from './DisplayCard.svelte';
	import GeneralSettings from './GeneralSettings.svelte';
	import UpdatesCard from './UpdatesCard.svelte';

	// both hosts put their bridge on window before the page's scripts run
	const dangerBridge = findDangerBridge(window);
	const dangerWords = dangerTexts();
</script>

<!-- the Settings tab, in the order the cards show -->
<div hidden={tabs.current !== 'set'}>
	<LanguageCard />
	<Card>
		<GeneralSettings />
		<DangerZone bridge={dangerBridge} texts={dangerWords} />
		<UpdatesCard />
	</Card>
	<ClaudeCard />
	<DisplayCard />
	<SetupCard {walkthrough} {texts} />
</div>
