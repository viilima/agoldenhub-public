<script lang="ts">
	// Settings → Saving: save the best copy by itself when a search ends (off), and, on the desktop, where files go.
	import { FilesFolderRow } from '@agoldenhub/page-parts';
	import { Card, SettingRow, Switch } from '@agoldenhub/svelte-components';
	import { options } from './options.svelte.js';
	import { texts } from './texts.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<Card heading={heading ? texts.savingHeading : undefined}>
	<SettingRow line title={texts.save.title} hint={texts.save.hint}>
		<Switch
			label={texts.save.title}
			checked={options.current.save}
			onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
				options.set('save', event.currentTarget.checked);
			}}
		/>
	</SettingRow>
	<FilesFolderRow />
</Card>
