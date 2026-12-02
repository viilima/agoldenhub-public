<script lang="ts">
	import { Card } from '@agoldenhub/svelte-components';
	import { tabs } from '#lib/state/index.js';
	import ClaudeCard from './ClaudeCard.svelte';
	import { DangerZone, SetupCard } from '@agoldenhub/page-parts';
	import { canOpen, walkthrough } from '#lib/components/setup/index.js';
	import DisplayCard from './DisplayCard.svelte';
	import GeneralSettings from './GeneralSettings.svelte';
	import UpdatesCard from './UpdatesCard.svelte';
</script>

<!-- the Settings tab, in the order the cards show -->
<div hidden={tabs.current !== 'set'}>
	<Card>
		<GeneralSettings />
		<DangerZone />
		<UpdatesCard />
	</Card>
	<ClaudeCard />
	<DisplayCard />
	<SetupCard {walkthrough} {canOpen} />
</div>
