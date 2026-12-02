<script lang="ts">
	// The flip sound: its name, a button to pick a sound file, and "Use default" while a picked one is in use.
	import { Button } from '@agoldenhub/svelte-components';
	import { pickSound, useDefaultSound } from './actions.js';
	import { coin } from './coin.svelte.js';
	import { texts } from './texts.js';

	let input: HTMLInputElement | undefined = $state();

	const name = $derived.by(() => {
		if (coin.soundError === 'tooBig') return texts.soundTooBig;
		if (coin.soundError === 'notSaved') return texts.soundNotSaved;
		return coin.sound ? coin.soundName || texts.soundCustom : texts.soundDefault;
	});

	function picked(event: Event & { currentTarget: HTMLInputElement }): void {
		const file = event.currentTarget.files?.[0];
		event.currentTarget.value = '';
		if (file) void pickSound(file);
	}
</script>

<div class="sound">
	<span class="label">{texts.sound}</span>
	<span class={['name', { bad: coin.soundError !== '' }]}>{name}</span>
	<Button size="small" onclick={() => input?.click()}>{texts.chooseSound}</Button>
	{#if coin.sound}
		<Button size="small" onclick={useDefaultSound}>{texts.useDefault}</Button>
	{/if}
	<input
		bind:this={input}
		type="file"
		accept="audio/*"
		hidden
		aria-label={texts.chooseSound}
		onchange={picked}
	/>
</div>

<style>
	.sound {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 10px;
		font-size: 14px;
	}
	.label {
		font-size: 12px;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.name {
		color: var(--muted);
		min-width: 0;
		overflow-wrap: anywhere;
		flex: 1 1 120px;
	}
	.name.bad {
		color: var(--bad);
	}
</style>
