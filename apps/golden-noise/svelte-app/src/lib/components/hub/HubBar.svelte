<script lang="ts">
	// The aGoldenHub bar at the bottom of the app, while Settings → aGoldenHub has it on.
	import { hubBar } from '@agoldenhub/page';
	import { RollingBar } from '@agoldenhub/svelte-components';
	import { openHub, OTHER_APPS } from './apps.js';
	import { texts } from './texts.js';
</script>

{#if hubBar.shown}
	<RollingBar
		items={OTHER_APPS}
		label={texts.more}
		actionText={texts.get}
		onaction={openHub}
		closeText={texts.hide}
		onclose={() => {
			hubBar.set(false);
		}}
	/>
{/if}
