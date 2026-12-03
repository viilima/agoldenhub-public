<script lang="ts">
	// Settings → aGoldenHub: one of the other aGolden apps, the link to aGoldenHub, and the switch for the bar (off at
	// first). Plain links: nothing is loaded or sent until the button is pressed.
	import { hubBar, openHub, type OtherApp } from '@agoldenhub/page';
	import { untrack } from 'svelte';
	import Button from './Button.svelte';
	import Card from './Card.svelte';
	import { hubTexts, type HubTexts } from './hub-texts.js';
	import SettingRow from './SettingRow.svelte';
	import Switch from './Switch.svelte';

	interface Props {
		/** `otherApps(catalog, leaveOut)` from @agoldenhub/page; one of them shows, picked when the card is made */
		apps: readonly OtherApp[];
		texts?: HubTexts;
		/** false when the start setup shows its own title instead */
		heading?: boolean;
	}

	let { apps, texts = hubTexts(false), heading = true }: Props = $props();

	const app = untrack(() => apps[Math.floor(Math.random() * apps.length)]);
</script>

<Card heading={heading ? texts.heading : undefined}>
	<p class="hint">{texts.why}</p>
	{#if app}
		<p class="app">
			<span aria-hidden="true">{app.icon}</span> <b>{app.title}</b>
			<span class="line">{app.line}</span>
		</p>
	{/if}
	<div class="row">
		<Button variant="gold" onclick={openHub}>{texts.get}</Button>
	</div>
	<SettingRow line title={texts.bar} hint={texts.barWhy}>
		<Switch
			label={texts.bar}
			checked={hubBar.shown}
			onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
				hubBar.set(event.currentTarget.checked);
			}}
		/>
	</SettingRow>
</Card>

<style>
	.hint {
		margin: 6px 0;
		font-size: 0.82rem;
		color: var(--dim);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		margin: 10px 0;
	}
	.app {
		margin: 8px 0;
		padding: 8px 10px;
		border-left: 2px solid var(--gold);
	}
	.line {
		color: var(--dim);
	}
</style>
