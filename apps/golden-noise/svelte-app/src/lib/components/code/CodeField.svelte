<script lang="ts">
	// The sound's code: shown, copied, and pasted back (here, or Ctrl+V anywhere outside a text field) to get the sound.
	import { Button } from '@agoldenhub/svelte-components';
	import { on } from 'svelte/events';
	import { sound } from '#lib/state/index.js';
	import { copyCode, loadCode } from './actions.js';
	import { codeOf, codeRead } from './model.js';
	import { texts } from './texts.js';

	const current = $derived(codeOf(sound.params));
	let typed = $state<string | null>(null);
	let field: HTMLInputElement | undefined = $state();
	const shown = $derived(typed ?? current);
	const readable = $derived(typed === null ? null : codeRead(typed));
	const bad = $derived(typed !== null && typed.trim() !== '' && !readable);
	const offerLoad = $derived(readable !== null && codeOf(readable) !== current);

	function load(text: string): void {
		if (loadCode(text)) typed = null;
	}

	$effect(() =>
		on(document, 'paste', (event) => {
			const target = event.target;
			if (target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
			const text = event.clipboardData?.getData('text') ?? '';
			if (codeRead(text)) {
				event.preventDefault();
				load(text);
			}
		})
	);
</script>

<div class="row">
	<input
		bind:this={field}
		class="field code"
		class:bad
		type="text"
		spellcheck="false"
		autocomplete="off"
		autocapitalize="characters"
		aria-label={texts.label}
		title={texts.why}
		value={shown}
		onfocus={(event) => {
			event.currentTarget.select();
		}}
		oninput={(event) => {
			typed = event.currentTarget.value;
		}}
		onpaste={(event) => {
			const text = event.clipboardData?.getData('text') ?? '';
			if (codeRead(text)) {
				event.preventDefault();
				load(text);
			}
		}}
		onkeydown={(event) => {
			if (event.key === 'Enter') load(event.currentTarget.value);
			else if (event.key === 'Escape') event.currentTarget.blur();
		}}
		onblur={() => {
			if (!offerLoad) typed = null;
		}}
	/>
	<Button
		onclick={async () => {
			if (await copyCode(current)) return;
			// no clipboard: the code, selected in its field, to copy by hand
			typed = null;
			field?.focus();
			field?.select();
		}}
	>
		{texts.copy}
	</Button>
	{#if offerLoad}
		<Button
			variant="gold"
			onclick={() => {
				load(typed ?? '');
			}}
		>
			{texts.load}
		</Button>
	{/if}
</div>
<p class="hint">{texts.hint}</p>

<style>
	.code {
		flex: 1 1 16rem;
		min-width: 0;
		font-family: ui-monospace, monospace;
		font-size: 0.9rem;
	}
</style>
