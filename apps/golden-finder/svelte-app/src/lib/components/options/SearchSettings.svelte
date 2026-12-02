<script lang="ts">
	// Settings → Where to look and How to look: the engines (all off at first), the search switches, how far to look.
	import { Card, SegmentedControl, SettingRow, Switch } from '@agoldenhub/svelte-components';
	import { DEPTH_IDS, DEPTHS, type DepthId, ENGINE_IDS, SWITCHES } from './data.js';
	import { options } from './options.svelte.js';
	import { texts } from './texts.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();

	const depth = $derived(DEPTHS[options.current.depth]);
	const depthChoices = DEPTH_IDS.map((value) => ({ value, label: texts.depths[value] }));
</script>

<Card heading={heading ? texts.whereHeading : undefined}>
	<p class="hint">{texts.whereHint}</p>
	{#each ENGINE_IDS as id (id)}
		<SettingRow line title={texts.engines[id].name} hint={texts.engines[id].hint}>
			<Switch
				label={texts.engines[id].name}
				checked={options.current.eng[id]}
				onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
					options.setEngine(id, event.currentTarget.checked);
				}}
			/>
		</SettingRow>
	{/each}
</Card>
<Card heading={heading ? texts.howHeading : undefined}>
	{#each SWITCHES as key (key)}
		<SettingRow line title={texts[key].title} hint={texts[key].hint}>
			<Switch
				label={texts[key].title}
				checked={options.current[key]}
				onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
					options.set(key, event.currentTarget.checked);
				}}
			/>
		</SettingRow>
	{/each}
	<SettingRow line title={texts.depth} hint={texts.depthHint(depth.imgs, depth.pages)}>
		<SegmentedControl
			options={depthChoices}
			value={options.current.depth}
			label={texts.depth}
			onselect={(value: DepthId) => {
				options.setDepth(value);
			}}
		/>
	</SettingRow>
</Card>
