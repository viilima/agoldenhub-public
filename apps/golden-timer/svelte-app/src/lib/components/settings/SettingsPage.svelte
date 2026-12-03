<script lang="ts">
	// The Settings tab: one card per group, in the order the start setup goes through them, then the start setup itself,
	// aGoldenHub and the danger zone. The host's rows show only when it offers them (each card says which).
	import { findDangerBridge, isFrench } from '@agoldenhub/page';
	import { SetupCard } from '@agoldenhub/page-parts';
	import { DangerZone, dangerTexts } from '@agoldenhub/svelte-components';
	import { walkthrough } from '#lib/components/setup/index.js';
	import DisplayCard from './DisplayCard.svelte';
	import HubBarSettings from './HubBarSettings.svelte';
	import LogCard from './LogCard.svelte';
	import RandomCard from './RandomCard.svelte';
	import TimesUpCard from './TimesUpCard.svelte';
	import WhileRunningCard from './WhileRunningCard.svelte';
	import WindowCard from './WindowCard.svelte';
	import { hasWindowOptions } from './window.js';

	// the hosts put their bridge on window before the page runs (none in a plain browser: the card draws nothing)
	const dangerBridge = findDangerBridge(window);
	const dangerWords = dangerTexts(isFrench);
</script>

<div class="settings">
	<RandomCard />
	<TimesUpCard />
	<WhileRunningCard />
	<LogCard />
	{#if hasWindowOptions()}
		<WindowCard />
	{/if}
	<DisplayCard />
	<SetupCard {walkthrough} />
	<HubBarSettings />
	<DangerZone bridge={dangerBridge} texts={dangerWords} />
</div>

<style>
	.settings {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
</style>
