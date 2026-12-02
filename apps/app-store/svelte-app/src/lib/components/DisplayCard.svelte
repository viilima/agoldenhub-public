<script lang="ts">
	import { hub, textSize, theme } from '#lib/state/index.js';
	import { VIEWS, type View } from '#lib/components/hub/index.js';
	import {
		Card,
		SegmentedControl,
		SettingRow,
		TextSizeControl
	} from '@agoldenhub/svelte-components';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();

	const THEME_OPTIONS = [
		{ value: 'dark', label: 'Dark' },
		{ value: 'light', label: 'Light' },
		{ value: 'amoled', label: 'AMOLED' }
	] as const;
</script>

<!-- Settings → Display: the view switch, the text size row and, under it, the Theme row -->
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
	<SettingRow
		title="Text size"
		hint="Click the percentage to go back to 100%. On a PC, Ctrl + mouse wheel also changes it."
	>
		<TextSizeControl
			percent={textSize.percent}
			onsmaller={() => {
				textSize.smaller();
			}}
			onbigger={() => {
				textSize.bigger();
			}}
			onreset={() => {
				textSize.reset();
			}}
		/>
	</SettingRow>
	<SettingRow title="Theme" hint="AMOLED is pure black: on a phone screen those pixels switch off.">
		<SegmentedControl
			variant="theme"
			label="Theme"
			options={THEME_OPTIONS}
			value={theme.current}
			onselect={(name: string) => {
				theme.set(name);
			}}
		/>
	</SettingRow>
</Card>
