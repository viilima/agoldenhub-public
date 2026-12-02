<script lang="ts">
	// "Time per day": stacked bars of the time each category shown counted on each of the last 7 or 30 days, the log and
	// the archive together (running timers so far). The bars stretch to the card's width; the labels are text over them,
	// so they keep their size.
	import { SegmentedControl } from '@agoldenhub/svelte-components';
	import { categories, timerLog } from '#lib/state/index.js';
	import { histColumns, histLayout, histSummary } from './charts.js';
	import { barDate, barLabel, hum } from './format.js';
	import { logView } from './logView.svelte.js';
	import { knownCats } from './model.js';
	import { HIST_HEIGHT, HIST_RANGES, HIST_WIDTH, type HistRange } from './presets.js';
	import { texts } from './texts.js';

	let { now }: { now: number } = $props();

	const ranges = HIST_RANGES.map((value) => ({ value, label: texts.histRange[value] }));
	const days = $derived(Number(logView.histRange));
	const cols = $derived(
		histColumns(timerLog.entries, knownCats(logView.cats, categories.list), days, now)
	);
	const layout = $derived(histLayout(cols, HIST_WIDTH));
	const summary = $derived(histSummary(cols));
	const across = (x: number): string => `${((x / HIST_WIDTH) * 100).toFixed(2)}%`;
</script>

<div class="box">
	<div class="head">
		<h3>{texts.histTitle}</h3>
		<SegmentedControl
			options={ranges}
			value={logView.histRange}
			label={texts.histLabel}
			onselect={(range: HistRange) => {
				logView.setHistRange(range);
			}}
		/>
	</div>
	{#if layout}
		<div class="chart" style:height="{HIST_HEIGHT}px">
			<svg
				viewBox="0 0 {HIST_WIDTH} {HIST_HEIGHT}"
				preserveAspectRatio="none"
				role="img"
				aria-label={texts.histTitle}
			>
				{#each layout.grid as line (line.ms)}
					<line x1="0" x2={HIST_WIDTH} y1={line.y} y2={line.y} />
				{/each}
				{#each layout.bars as bar (bar.key)}
					<rect x={bar.x} y={bar.y} width={bar.w} height={bar.h} fill={categories.color(bar.cat)}>
						<title>
							{barDate(bar.day, texts.locale)} · {categories.byId(bar.cat).name} · {hum(
								bar.ms,
								texts.time
							)}
						</title>
					</rect>
				{/each}
			</svg>
			{#each layout.grid as line (line.ms)}
				<span class="tick" style:top="{line.y - 2}px">{hum(line.ms, texts.time)}</span>
			{/each}
			{#each layout.labels as label (label.day)}
				<span class="day" style:left={across(label.x)}>
					{barLabel(label.day, days <= 7, texts.locale)}
				</span>
			{/each}
		</div>
		<p class="foot">
			{texts.histFoot(
				hum(summary.total, texts.time),
				hum(summary.average, texts.time)
			)}{summary.active < summary.days ? texts.histActive(summary.active, summary.days) : ''}
		</p>
	{:else}
		<p class="none">{texts.histEmpty(days)}</p>
	{/if}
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
	.chart {
		position: relative;
	}
	svg {
		display: block;
		width: 100%;
		height: 100%;
	}
	line {
		stroke: var(--line);
		vector-effect: non-scaling-stroke;
	}
	.tick,
	.day {
		position: absolute;
		font-size: 10px;
		color: var(--muted);
		white-space: nowrap;
		pointer-events: none;
	}
	.tick {
		left: 2px;
		transform: translateY(-100%);
	}
	.day {
		bottom: 2px;
		transform: translateX(-50%);
	}
	.foot,
	.none {
		color: var(--muted);
		font-size: 13px;
		margin: 6px 0 0;
	}
</style>
