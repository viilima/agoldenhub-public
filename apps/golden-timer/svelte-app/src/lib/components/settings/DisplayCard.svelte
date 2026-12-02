<script lang="ts">
	// Settings → Display: text size and theme, as on the hub's Display card.
	import {
		Card,
		SegmentedControl,
		SettingRow,
		TextSizeControl
	} from '@agoldenhub/svelte-components';
	import { THEMES } from '@agoldenhub/page';
	import { textSize, theme } from '#lib/state/index.js';
	import { texts } from './texts.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();

	const themeOptions = THEMES.map((value) => ({ value, label: texts.themes[value] }));
</script>

<Card heading={heading ? texts.displayCard : undefined}>
	<SettingRow title={texts.textSize.title} hint={texts.textSize.hint}>
		<TextSizeControl
			percent={textSize.percent}
			smallerLabel={texts.smaller}
			biggerLabel={texts.bigger}
			resetTitle={texts.resetSize}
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
	<SettingRow title={texts.theme.title} hint={texts.theme.hint}>
		<SegmentedControl
			variant="theme"
			label={texts.theme.title}
			options={themeOptions}
			value={theme.current}
			onselect={(name: string) => {
				theme.set(name);
			}}
		/>
	</SettingRow>
</Card>
