<script lang="ts">
	// The Find tab: the picture (dropped, pasted, chosen or linked), its search, the best copy and every copy found.
	// A paste or a drop anywhere on the page brings a picture in (not a paste into a text field).
	import { on } from 'svelte/events';
	import { optionTexts, options } from '#lib/components/options/index.js';
	import { bestOf, sorted } from '#lib/match/index.js';
	import { dropped, pasted } from './input/actions.js';
	import DropCard from './input/DropCard.svelte';
	import BestCard from './results/BestCard.svelte';
	import LookView from './results/LookView.svelte';
	import { emptyMessage } from './results/model.js';
	import ResultList from './results/ResultList.svelte';
	import { texts as resultTexts } from './results/texts.js';
	import SourceCard from './search/SourceCard.svelte';
	import { find } from './state.svelte.js';

	const run = $derived(find.run);
	const inPx = $derived(find.input ? find.input.w * find.input.h : 1);
	const list = $derived(run ? sorted(run.found, options.current.sort) : []);
	const best = $derived(run ? bestOf(run.found) : null);
	const empty = $derived(
		run && !run.on && !run.found.length
			? resultTexts.empty(
					emptyMessage(run.chips, options.current.small, options.current.depth),
					(id) => optionTexts.engines[id].name
				)
			: ''
	);

	const isField = (target: EventTarget | null): boolean =>
		target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;

	$effect(() => {
		const offs = [
			on(window, 'paste', (event) => {
				const work = pasted(event.clipboardData, isField(event.target));
				if (work) event.preventDefault();
			}),
			on(document, 'dragover', (event) => {
				event.preventDefault();
				find.dragging = true;
			}),
			on(document, 'dragleave', (event) => {
				if (!event.relatedTarget) find.dragging = false;
			}),
			on(document, 'drop', (event) => {
				event.preventDefault();
				void dropped(event.dataTransfer);
			})
		];
		return () => {
			for (const off of offs) off();
		};
	});
</script>

<div class="find">
	{#if find.input}
		<SourceCard input={find.input} {run} />
	{:else}
		<DropCard />
	{/if}
	{#if run}
		{#if best}<BestCard {best} {list} {inPx} running={run.on} />{/if}
		{#if list.length}
			<ResultList {list} {best} {inPx} sort={options.current.sort} />
		{/if}
		{#if empty}<p class="empty">{empty}</p>{/if}
	{/if}
</div>
{#if find.look}
	<LookView
		copy={find.look}
		onclose={() => {
			find.look = null;
		}}
	/>
{/if}

<style>
	.find {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.empty {
		margin: 0;
		padding: 18px;
		border: 1px dashed var(--line);
		border-radius: 12px;
		text-align: center;
		color: var(--muted);
	}
</style>
