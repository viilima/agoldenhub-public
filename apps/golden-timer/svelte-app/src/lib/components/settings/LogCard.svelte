<script lang="ts">
	// Settings → Log: group the log by day, show the note boxes.
	import { Card } from '@agoldenhub/svelte-components';
	import { logPrefs } from '#lib/state/index.js';
	import SwitchRow from './SwitchRow.svelte';
	import { texts } from './texts.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<Card heading={heading ? texts.logCard : undefined}>
	<SwitchRow
		{...texts.groupDay}
		checked={logPrefs.groupDay}
		onswitch={(on: boolean) => {
			logPrefs.setGroupDay(on);
		}}
	/>
	<SwitchRow
		{...texts.notes}
		checked={logPrefs.notes}
		onswitch={(on: boolean) => {
			logPrefs.setNotes(on);
		}}
	/>
</Card>
