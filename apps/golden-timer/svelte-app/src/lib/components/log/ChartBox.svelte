<script lang="ts" generics="Range extends string">
	// The frame both log charts sit in: a title, the range switch next to it, then the chart.
	import type { Snippet } from 'svelte';
	import { SegmentedControl } from '@agoldenhub/svelte-components';

	interface Props {
		title: string;
		/** the range switch: its options, the one picked, its accessible name */
		ranges: readonly { value: Range; label: string }[];
		range: Range;
		rangeLabel: string;
		onrange: (range: Range) => void;
		children: Snippet;
	}

	let { title, ranges, range, rangeLabel, onrange, children }: Props = $props();
</script>

<div class="box">
	<div class="head">
		<h3>{title}</h3>
		<SegmentedControl options={ranges} value={range} label={rangeLabel} onselect={onrange} />
	</div>
	{@render children()}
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
</style>
