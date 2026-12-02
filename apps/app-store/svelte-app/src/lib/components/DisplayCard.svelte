<script lang="ts">
	import { hub } from '#lib/state/index.js';
	import { VIEWS, type View } from '#lib/components/hub/index.js';
	import { Card, SegmentedControl, SettingRow } from '@agoldenhub/svelte-components';
	import { DisplayRows } from '@agoldenhub/page-parts';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<!-- Settings → Display: the view switch, then the shared Text size and Theme rows -->
<Card heading={heading ? 'Display' : undefined} style="margin-top: 10px">
	<SettingRow
		title="Apps list"
		hint="How the apps are shown on the Apps tab (also switched with the buttons next to its search box)."
	>
		<SegmentedControl
			label="Apps list"
			options={hub.hasList ? VIEWS : []}
			value={hub.view}
			onselect={(view: View) => {
				hub.setView(view);
			}}
		/>
	</SettingRow>
	<DisplayRows />
</Card>
