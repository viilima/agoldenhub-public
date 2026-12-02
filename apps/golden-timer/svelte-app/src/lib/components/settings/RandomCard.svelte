<script lang="ts">
	// Settings → Random timer: keep the time secret, auto-repeat, start it when you win your call.
	import { Card } from '@agoldenhub/svelte-components';
	import { randomTimer } from '#lib/components/random/index.js';
	import SwitchRow from './SwitchRow.svelte';
	import { texts } from './texts.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<Card heading={heading ? texts.randomCard : undefined}>
	<SwitchRow
		{...texts.hide}
		checked={randomTimer.hide}
		onswitch={(on: boolean) => {
			randomTimer.setHide(on);
		}}
	/>
	<SwitchRow
		{...texts.repeat}
		checked={randomTimer.range.repeat}
		onswitch={(on: boolean) => {
			randomTimer.setRepeat(on);
		}}
	/>
	<SwitchRow
		{...texts.auto}
		checked={randomTimer.auto}
		onswitch={(on: boolean) => {
			randomTimer.setAuto(on);
		}}
	/>
</Card>
