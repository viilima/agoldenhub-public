<script lang="ts">
	// Settings → While a timer runs: keep the screen awake (the host's when it offers it), and Android's watchdog and bubble.
	import { Card } from '@agoldenhub/svelte-components';
	import { host } from '#lib/components/native/index.js';
	import { hostRow } from './hostRow.js';
	import { keepAwake } from '#lib/components/timesup/index.js';
	import SwitchRow from './SwitchRow.svelte';
	import { texts } from './texts.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<Card heading={heading ? texts.runningCard : undefined}>
	{#if host.offers('keepAwake')}
		<SwitchRow {...hostRow('keepAwake', texts.awake)} />
	{:else}
		<SwitchRow
			{...texts.awake}
			checked={keepAwake.enabled}
			onswitch={(on: boolean) => {
				keepAwake.setEnabled(on);
			}}
		/>
	{/if}
	{#if host.offers('watchdog')}
		<SwitchRow {...hostRow('watchdog', texts.watchdog)} />
	{/if}
	{#if host.offers('bubble')}
		<SwitchRow {...hostRow('bubble', texts.bubble)} />
	{/if}
</Card>
