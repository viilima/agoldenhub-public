<script lang="ts">
	// Settings → aGoldenHub: one of the other aGolden apps, the link to aGoldenHub, and the switch for the bar (off at
	// first). Plain links: nothing is loaded or sent until the button is pressed.
	import { hubBar } from '@agoldenhub/page';
	import { Button, Card, SettingRow, Switch } from '@agoldenhub/svelte-components';
	import { openHub, OTHER_APPS } from './apps.js';
	import { texts } from './texts.js';

	const app = OTHER_APPS[Math.floor(Math.random() * OTHER_APPS.length)];
</script>

<Card heading={texts.heading}>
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
	.app {
		margin: 8px 0;
		padding: 8px 10px;
		border-left: 2px solid var(--gold);
	}
	.line {
		color: var(--dim);
	}
</style>
