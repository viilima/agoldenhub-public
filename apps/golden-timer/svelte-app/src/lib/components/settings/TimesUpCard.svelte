<script lang="ts">
	// Settings → When time's up: flash, pop up on top (desktop), vibrate-only (Android), the alarm sounds and volume.
	import { Card } from '@agoldenhub/svelte-components';
	import { host } from '#lib/components/native/index.js';
	import { hostRow } from './hostRow.js';
	import { timesUp } from '#lib/components/timesup/index.js';
	import AlarmSounds from './AlarmSounds.svelte';
	import AlarmVolume from './AlarmVolume.svelte';
	import SwitchRow from './SwitchRow.svelte';
	import { texts } from './texts.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<Card heading={heading ? texts.timesUpCard : undefined}>
	<SwitchRow
		{...texts.flash}
		checked={timesUp.flash}
		onswitch={(on: boolean) => {
			timesUp.setFlash(on);
		}}
	/>
	{#if host.offers('raise')}
		<SwitchRow
			{...texts.front}
			checked={host.front}
			onswitch={(on: boolean) => {
				host.setFront(on);
			}}
		/>
	{/if}
	{#if host.offers('vibrateOnly')}
		<SwitchRow {...hostRow('vibrateOnly', texts.vibrateOnly)} />
	{/if}
	<AlarmSounds />
	<AlarmVolume />
</Card>
