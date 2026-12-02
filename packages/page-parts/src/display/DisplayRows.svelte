<script lang="ts">
	// The Text size and Theme rows every aGolden page shows in Settings → Display, on the page's shared text size and
	// theme state (@agoldenhub/page). The app puts them in its own card, next to any rows of its own.
	import { SegmentedControl, SettingRow, TextSizeControl } from '@agoldenhub/svelte-components';
	import { isFrench, textSize, theme, THEMES } from '@agoldenhub/page';
	import { displayTexts } from './texts.js';

	const texts = displayTexts(isFrench);
	const themeOptions = THEMES.map((value) => ({ value, label: texts.themes[value] }));
</script>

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
