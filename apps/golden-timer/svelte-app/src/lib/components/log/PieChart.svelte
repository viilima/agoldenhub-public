<script lang="ts">
	// "Time by category": a pie of the time each category shown counted today, this week (from Monday) or ever, the log
	// and the archive together (running timers so far), with a legend: colour, name, timers run, time and share.
	import { SegmentedControl } from '@agoldenhub/svelte-components';
	import { categories, timerLog } from '#lib/state/index.js';
	import { pieFrom, pieSlices } from './charts.js';
	import { dayStart, hum, percent, weekStart } from './format.js';
	import { logView } from './logView.svelte.js';
	import { knownCats } from './model.js';
	import { PIE_RANGES, type PieRange } from './presets.js';
	import { texts } from './texts.js';

	let { now }: { now: number } = $props();

	const ranges = PIE_RANGES.map((value) => ({ value, label: texts.pieRange[value] }));
	const from = $derived(pieFrom(logView.pieRange, dayStart(now), weekStart(now)));
	const slices = $derived(
		pieSlices(timerLog.entries, knownCats(logView.cats, categories.list), from, now)
	);
</script>

<div class="box">
	<div class="head">
		<h3>{texts.pieTitle}</h3>
		<SegmentedControl
			options={ranges}
			value={logView.pieRange}
			label={texts.pieLabel}
			onselect={(range: PieRange) => {
				logView.setPieRange(range);
			}}
		/>
	</div>
	<div class="row">
		<svg viewBox="-1.1 -1.1 2.2 2.2" role="img" aria-label={texts.pieTitle}>
			{#each slices as slice (slice.cat)}
				{@const name = categories.byId(slice.cat).name}
				{#if slice.path === null}
					<circle r="1" fill={categories.color(slice.cat)}><title>{name}</title></circle>
				{:else}
					<path d={slice.path} fill={categories.color(slice.cat)}>
						<title>{name} · {texts.runs(slice.runs)} · {hum(slice.ms, texts.time)}</title>
					</path>
				{/if}
			{:else}
				<circle class="empty" r="1" />
			{/each}
		</svg>
		<ul>
			{#each slices as slice (slice.cat)}
				<li>
					<span class="dot" style:background={categories.color(slice.cat)}></span>
					<span class="name">{categories.byId(slice.cat).name}</span>
					<span class="runs" title={texts.runsTitle}>{texts.runs(slice.runs)}</span>
					<b>{hum(slice.ms, texts.time)}</b>
					<small>{percent(slice.share, texts.locale)}</small>
				</li>
			{:else}
				<li class="none">{texts.pieEmpty[logView.pieRange]}</li>
			{/each}
		</ul>
	</div>
</div>

<style>
	.box {
		margin-top: 14px;
		border: 1px solid var(--line);
		border-radius: 14px;
		padding: 12px 14px;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 10px;
	}
	h3 {
		margin: 0;
		font-size: 15px;
	}
	.row {
		display: flex;
		gap: 18px;
		align-items: center;
		flex-wrap: wrap;
	}
	svg {
		width: 150px;
		height: 150px;
		flex: none;
	}
	path {
		stroke: var(--card);
		stroke-width: 0.02;
	}
	.empty {
		fill: none;
		stroke: var(--line);
		stroke-width: 0.04;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		flex: 1;
		min-width: 170px;
		display: grid;
		gap: 6px;
	}
	li {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 14px;
	}
	.dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		flex: none;
	}
	.name {
		flex: 1;
		overflow-wrap: anywhere;
	}
	b {
		white-space: nowrap;
	}
	.runs {
		white-space: nowrap;
		font-size: 12.5px;
		font-weight: 700;
		padding: 1px 7px;
		border-radius: 999px;
		background: var(--card2);
	}
	small {
		color: var(--muted);
		min-width: 3.2em;
		text-align: right;
	}
	.none {
		color: var(--muted);
	}
</style>
