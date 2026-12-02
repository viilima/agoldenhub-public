<!-- Settings → Display: the shared card with the hub's own row, how the Apps tab shows the apps -->
<script lang="ts">
	import { hub } from '#lib/state/index.js';
	import { VIEWS, type View } from '#lib/components/hub/index.js';
	import { DisplayCard, SegmentedControl, SettingRow } from '@agoldenhub/svelte-components';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<DisplayCard {heading}>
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
</DisplayCard>
