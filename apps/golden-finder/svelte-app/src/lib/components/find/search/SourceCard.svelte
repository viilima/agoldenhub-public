<script lang="ts">
	// The picture being looked up: its size and file, Find the biggest / Search again, Stop, Another picture, the
	// engines' chips, the progress bar and the status line.
	import { Button, Card, ProgressBar } from '@agoldenhub/svelte-components';
	import { hostOf } from '#lib/addresses/index.js';
	import { fmtPx, units } from '#lib/match/index.js';
	import { inputMeta } from '../input/model.js';
	import type { Input } from '../types.js';
	import { another, start, stop } from './actions.js';
	import EngineChips from './EngineChips.svelte';
	import { progressPct, statusOf } from './model.js';
	import type { Run } from './run.svelte.js';
	import { texts } from './texts.js';

	let { input, run }: { input: Input; run: Run | null } = $props();

	const running = $derived(!!run?.on);
	const meta = $derived(inputMeta(input, hostOf(input.url), units));
</script>

<Card>
	<div class="src">
		{#if input.thumb}<img src={input.thumb} alt="" />{/if}
		<div class="inf">
			<div class="kv">{texts.yours}</div>
			<b>{fmtPx(input.w, input.h)}</b>
			<div class="kv">{meta}</div>
			<div class="row">
				{#if running}
					<Button variant="ghost" onclick={stop}>{texts.stop}</Button>
				{:else}
					<Button variant="gold" onclick={start}>{run ? texts.again : texts.go}</Button>
				{/if}
				<Button variant="ghost" onclick={another}>{texts.another}</Button>
			</div>
		</div>
	</div>
	{#if run}
		<EngineChips {run} />
		{#if running}
			<div class="bar">
				<ProgressBar
					width={`${progressPct(run.doneImgs, run.queued, run.enginesLeft, run.lim)}%`}
				/>
			</div>
		{/if}
		{#if running}<p class="status">{texts.status(statusOf(run))}</p>{/if}
		<!-- announced once per phase: "Searching…", then the final counts -->
		<p class={running ? 'hidden' : 'status'} role="status">
			{running ? texts.searching : texts.status(statusOf(run))}
		</p>
	{/if}
</Card>

<style>
	.src {
		display: flex;
		gap: 14px;
		align-items: flex-start;
	}
	img {
		width: 140px;
		max-height: 140px;
		object-fit: contain;
		border-radius: 8px;
		background: var(--well);
	}
	.inf {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.kv {
		font-size: 0.85rem;
		color: var(--muted);
	}
	b {
		display: block;
		font-size: 1.3rem;
	}
	.bar {
		margin-top: 12px;
	}
	.status {
		margin: 8px 0 0;
		font-size: 0.85rem;
		color: var(--muted);
	}
	.hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
