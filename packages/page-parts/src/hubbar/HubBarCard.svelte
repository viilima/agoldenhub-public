<script lang="ts">
	// Settings → aGoldenHub: what the hub is, one of the other apps, "Get aGoldenHub", and the switch for the bar.
	import { Card, SettingRow, Switch } from '@agoldenhub/svelte-components';
	import type { HubBar } from './hubBar.svelte.js';
	import GetHub from './GetHub.svelte';
	import HubBarApp from './HubBarApp.svelte';
	import { hubBarTexts as texts } from './texts.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { bar, heading = true }: { bar: HubBar; heading?: boolean } = $props();
</script>

<Card heading={heading ? texts.heading : undefined}>
	<p class="why">{texts.why}</p>
	{#if bar.current}
		<div class="box"><HubBarApp app={bar.current} /></div>
	{/if}
	<GetHub />
	<SettingRow title={texts.show} hint={texts.showWhy}>
		<Switch
			label={texts.show}
			bind:checked={
				() => bar.shown,
				(on) => {
					bar.setShown(on);
				}
			}
		/>
	</SettingRow>
</Card>

<style>
	.why {
		font-size: 13px;
		color: var(--muted);
		margin: 0 0 6px;
	}
	.box {
		display: flex;
		align-items: center;
		padding: 8px 10px;
		margin: 6px 0 10px;
		border-left: 2px solid var(--gold);
		background: color-mix(in srgb, var(--gold) 6%, transparent);
	}
</style>
