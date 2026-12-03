<script lang="ts">
	// The aGoldenHub bar at the bottom of an aGolden app (not the hub), while Settings → aGoldenHub has it on
	// (@agoldenhub/page hubBar): the other apps one after the other, "Get aGoldenHub" and ✕.
	import { hubBar, openHub, type OtherApp } from '@agoldenhub/page';
	import { hubTexts, type HubTexts } from './hub-texts.js';
	import RollingBar from './RollingBar.svelte';

	/** `apps`: `otherApps(catalog, leaveOut)` from @agoldenhub/page */
	let { apps, texts = hubTexts(false) }: { apps: readonly OtherApp[]; texts?: HubTexts } = $props();
</script>

{#if hubBar.shown}
	<RollingBar
		items={apps}
		label={texts.more}
		actionText={texts.get}
		onaction={openHub}
		closeText={texts.hide}
		onclose={() => {
			hubBar.set(false);
		}}
	/>
{/if}
