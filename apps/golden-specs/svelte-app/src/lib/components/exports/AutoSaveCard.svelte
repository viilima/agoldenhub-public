<script lang="ts">
	// Settings → Saved reports: "Save a report by itself when something changed" (off until the user turns it on).
	import { Card, SettingRow, Switch } from '@agoldenhub/svelte-components';
	import { exportsState } from './exports.svelte.js';
	import { texts } from './texts.js';

	let { heading = true }: { heading?: boolean } = $props();

	exportsState.load();
</script>

<Card heading={heading ? texts.heading : undefined}>
	<SettingRow line title={texts.autoSave} hint={texts.autoSaveHint}>
		<Switch
			label={texts.autoSave}
			checked={exportsState.autoSave}
			onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
				exportsState.setAutoSave(event.currentTarget.checked);
			}}
		/>
	</SettingRow>
</Card>
