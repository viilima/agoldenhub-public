<script module lang="ts">
	/** a line across the track (a limit), with the side beyond it striped */
	export interface SliderMark {
		/** where, 0…1 along the track */
		at: number;
		/** which side is beyond the limit: 'min' stripes below it, 'max' above it */
		beyond: 'min' | 'max';
		/** solid line (the value is held there) instead of dashed */
		solid?: boolean;
	}
</script>

<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'oninput'> {
		label: string;
		value: number;
		min: number;
		max: number;
		step: number;
		/** the value as read next to the track ("120 Hz") */
		text: string;
		/** a longer explanation (the row's tooltip) */
		hint?: string;
		/** 'locked': red with 🔒; 'warn': orange with ⚠ */
		tone?: 'plain' | 'locked' | 'warn';
		mark?: SliderMark | null;
		disabled?: boolean;
		oninput: (value: number) => void;
	}

	let {
		label,
		value,
		min,
		max,
		step,
		text,
		hint = '',
		tone = 'plain',
		mark = null,
		disabled = false,
		oninput,
		...rest
	}: Props = $props();

	const fill = $derived(max > min ? (100 * (value - min)) / (max - min) : 0);
	const id = $props.id();
</script>

<!-- one row: name, track, value; the name and value change colour with `tone` -->
<div class={['slider', tone]} title={hint || undefined} {...rest}>
	<label for={id}>{label}</label>
	<input
		{id}
		type="range"
		{min}
		{max}
		{step}
		{value}
		{disabled}
		style:--fill="{fill}%"
		oninput={(event) => {
			oninput(+event.currentTarget.value);
			// the owner may keep or correct the value: put the thumb where the value now is
			event.currentTarget.value = String(value);
		}}
	/>
	{#if mark}
		<i
			class={['mark', mark.beyond, { solid: mark.solid }]}
			style:--at={Math.max(0, Math.min(1, mark.at))}
		>
			<u></u><em></em>
		</i>
	{/if}
	<output for={id}>{text}</output>
</div>

<style>
	.slider {
		display: grid;
		grid-template-columns: 8.5rem 1fr 5.6rem;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.88rem;
	}
	@media (max-width: 560px) {
		.slider {
			grid-template-columns: 6.5rem 1fr 4.6rem;
		}
	}
	label {
		grid-column: 1;
		grid-row: 1;
		color: var(--text);
	}
	input {
		grid-column: 2;
		grid-row: 1;
		appearance: none;
		width: 100%;
		height: 1.9rem;
		margin: 0;
		background: transparent;
		cursor: pointer;
		touch-action: pan-y;
		--track: var(--gold);
	}
	input::-webkit-slider-runnable-track {
		height: 0.4rem;
		border-radius: 0.4rem;
		background: linear-gradient(to right, var(--track) var(--fill), var(--line) var(--fill));
	}
	input::-moz-range-track {
		height: 0.4rem;
		border-radius: 0.4rem;
		background: linear-gradient(to right, var(--track) var(--fill), var(--line) var(--fill));
	}
	input::-webkit-slider-thumb {
		appearance: none;
		width: 1.35rem;
		height: 1.35rem;
		margin-top: -0.48rem;
		border-radius: 50%;
		background: var(--track);
		border: 2px solid var(--card);
	}
	input::-moz-range-thumb {
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		background: var(--track);
		border: 2px solid var(--card);
	}
	input:disabled {
		cursor: default;
		opacity: 0.5;
	}
	output {
		grid-column: 3;
		grid-row: 1;
		text-align: right;
		color: var(--text);
		font-variant-numeric: tabular-nums;
		font-size: 0.84rem;
	}
	.locked input {
		--track: var(--bad);
	}
	.locked label,
	.locked output {
		color: var(--bad);
	}
	.warn label,
	.warn output {
		color: var(--warn);
	}
	.locked label::after {
		content: ' 🔒';
		font-size: 0.75em;
	}
	.warn label::after {
		content: ' ⚠';
		font-size: 0.8em;
	}
	/* the thumb's centre runs from half a thumb in to half a thumb from the end */
	.mark {
		grid-column: 2;
		grid-row: 1;
		position: relative;
		height: 1.9rem;
		pointer-events: none;
		--x: calc(0.675rem + (100% - 1.35rem) * var(--at));
	}
	.mark u {
		position: absolute;
		top: 0.75rem;
		height: 0.4rem;
		border-radius: 0.4rem;
		background: repeating-linear-gradient(
			135deg,
			color-mix(in srgb, var(--bad) 75%, transparent) 0 0.22rem,
			color-mix(in srgb, var(--bad) 20%, transparent) 0.22rem 0.44rem
		);
	}
	.mark.max u {
		left: var(--x);
		right: 0;
	}
	.mark.min u {
		left: 0;
		width: var(--x);
	}
	.mark em {
		position: absolute;
		left: var(--x);
		top: 0.3rem;
		height: 1.3rem;
		margin-left: -1px;
		border-left: 2px dashed var(--ok);
	}
	.mark.solid em {
		border-left-style: solid;
	}
</style>
