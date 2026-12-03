<script lang="ts">
	import { textSize, theme, THEMES } from '@agoldenhub/page';
	import type { Snippet } from 'svelte';
	import Card from './Card.svelte';
	import { displayTexts, type DisplayTexts } from './display-texts.js';
	import SegmentedControl from './SegmentedControl.svelte';
	import SettingRow from './SettingRow.svelte';
	import TextSizeControl from './TextSizeControl.svelte';

	interface Props {
		/** false when the start setup shows its own title instead */
		heading?: boolean;
		/** its words (`displayTexts(french)`; English when not given) */
		texts?: DisplayTexts;
		/** the app's own display rows, above Text size */
		children?: Snippet;
	}

	let { heading = true, texts = displayTexts(false), children }: Props = $props();

	const themeOptions = $derived(THEMES.map((value) => ({ value, label: texts.themes[value] })));
</script>

<!-- Settings → Display: the app's own rows, the text size row and, under it, the Theme row (@agoldenhub/page's
     textSize and theme, the same in every aGolden app) -->
<Card heading={heading ? texts.heading : undefined} style="margin-top: 10px">
	{@render children?.()}
	<SettingRow title={texts.textSize} hint={texts.textSizeHint}>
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
	<SettingRow title={texts.theme} hint={texts.themeHint}>
		<SegmentedControl
			variant="theme"
			label={texts.theme}
			options={themeOptions}
			value={theme.current}
			onselect={(name: string) => {
				theme.set(name);
			}}
		/>
	</SettingRow>
</Card>
