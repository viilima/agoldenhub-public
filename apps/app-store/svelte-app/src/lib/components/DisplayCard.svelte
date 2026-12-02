<script lang="ts">
	import { hub, textSize, theme } from '#lib/state/index.js';
	import { VIEWS, type View } from '#lib/components/hub/index.js';
	import { Card, SegmentedControl, SettingRow } from '@agoldenhub/svelte-components';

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
		<div class="text-size">
			<button
				type="button"
				aria-label="Smaller text"
				onclick={() => {
					textSize.smaller();
				}}
			>
				A−
			</button>
			<!-- a plain span, as it has always been: a click shortcut next to the two buttons -->
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
			<span
				class="percent"
				title="Back to 100%"
				onclick={() => {
					textSize.reset();
				}}
			>
				{textSize.percent}
			</span>
			<button
				type="button"
				aria-label="Bigger text"
				onclick={() => {
					textSize.bigger();
				}}
			>
				A+
			</button>
		</div>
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

<style>
	.text-size {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		margin: 0;
		padding: 6px 10px;
		font:
			600 13px/1.2 system-ui,
			sans-serif;
		width: max-content;
		max-width: 100%;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: transparent;
	}
	button {
		all: unset;
		cursor: pointer;
		min-width: 34px;
		height: 30px;
		padding: 0 8px;
		border-radius: 999px;
		text-align: center;
		font-weight: 800;
		color: #17120b;
		background: linear-gradient(#f6cd70, #d49a3e);
	}
	button:active {
		transform: scale(0.95);
	}
	.percent {
		min-width: 44px;
		text-align: center;
		color: var(--text);
	}
</style>
