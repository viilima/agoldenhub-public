<script lang="ts">
	// My speakers (on the Make tab): the list, the warning when the sound is outside what's safe, and adding some.
	import { Button, Card } from '@agoldenhub/svelte-components';
	import { making } from '#lib/components/file/making.svelte.js';
	import { makeSafe } from '#lib/components/sound/actions.js';
	import { sound, speakers } from '#lib/state/index.js';
	import { addByHand, lookUp } from './actions.js';
	import { lookup } from './lookup.svelte.js';
	import { outside } from './model.js';
	import { LIMITED_KEYS } from './presets.js';
	import SpeakerItem from './SpeakerItem.svelte';
	import { texts } from './texts.js';

	const risky = $derived.by(() => {
		if (!speakers.limits) return [];
		const fix = outside(sound.params, speakers.limits);
		return LIMITED_KEYS.filter((key) => key in fix);
	});
</script>

<Card>
	<h2 class="sec">{texts.heading}</h2>
	<p class="hint">{texts.intro}</p>
	<div class="list">
		{#each speakers.list as speaker (speaker.id)}
			<SpeakerItem {speaker} />
		{/each}
	</div>
	{#if risky.length && speakers.inUse}
		<div class="warn" role="status">
			<span>
				{texts.outside(speakers.inUse.name, risky.map((k) => texts.limitNames[k]).join(', '))}
			</span>
			<Button size="small" disabled={making.busy} onclick={makeSafe}>{texts.makeSafe}</Button>
		</div>
	{/if}
	<div class="row">
		<input
			class="name"
			type="text"
			placeholder={texts.namePlaceholder}
			aria-label={texts.namePlaceholder}
			bind:value={lookup.name}
			onkeydown={(event) => {
				if (event.key === 'Enter') void lookUp(lookup.name);
			}}
		/>
		<Button disabled={lookup.busy} onclick={() => void lookUp(lookup.name)}>{texts.lookUp}</Button>
		<Button
			title={texts.byHandWhy}
			onclick={() => {
				addByHand(lookup.name);
			}}
		>
			{texts.byHand}
		</Button>
	</div>
	{#if lookup.message}<p class="hint" role="status">{lookup.message}</p>{/if}
</Card>

<style>
	.list {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.warn {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		margin-top: 10px;
		padding: 8px 12px;
		border: 1px solid var(--warn);
		border-radius: 10px;
		background: color-mix(in srgb, var(--warn) 8%, transparent);
		font-size: 0.88rem;
	}
	.warn span {
		flex: 1 1 14rem;
	}
	.name {
		flex: 1 1 12rem;
		min-width: 0;
		padding: 8px 10px;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--card2);
		color: var(--text);
		font: inherit;
	}
</style>
