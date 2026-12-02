<script lang="ts">
	// One timer in the Running list: its name and category colour, what is left, a fuse, a line about it, its buttons.
	import type { Snippet } from 'svelte';
	import { ProgressBar } from '@agoldenhub/svelte-components';
	import type { TimerState } from './saved.js';
	import { texts } from './texts.js';

	interface Props {
		name: string;
		/** the category's colour */
		color: string;
		phase: TimerState;
		/** what is left ("04:12", "??:??", "Done!") */
		digits: string;
		/** a line under the digits ("of 05:00 · Est. done 10:08") */
		detail: string;
		/** how much of the fuse is left, 0–100 */
		percent: number;
		/** the time is secret: a fuse that only crawls */
		mystery?: boolean;
		/** where it comes from, beside its name */
		source?: string;
		/** its buttons */
		children: Snippet;
	}

	let {
		name,
		color,
		phase,
		digits,
		detail,
		percent,
		mystery = false,
		source,
		children
	}: Props = $props();

	const pill = $derived(
		phase === 'ringing' ? texts.done : phase === 'paused' ? texts.paused : texts.running
	);
</script>

<li class={['tcard', phase]} aria-label={name}>
	<div class="head">
		<span class="dot" style:background={color}></span>
		<b class="name">{name}</b>
		{#if source}<small class="muted">{source}</small>{/if}
		<span class="pill">{pill}</span>
	</div>
	<div class="left">
		<span class="digits">{digits}</span>
		{#if detail}<small class="muted">{detail}</small>{/if}
	</div>
	{#if mystery && phase !== 'ringing'}
		<div class="mystery"></div>
	{:else}
		<ProgressBar width="{percent}%" />
	{/if}
	<div class="buttons">
		{@render children()}
	</div>
</li>

<style>
	.tcard {
		list-style: none;
		border: 1px solid var(--line);
		border-radius: 12px;
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		background: var(--card2);
		min-width: 0;
	}
	.tcard.ringing {
		border-color: var(--gold);
		animation: ring 0.5s ease-in-out infinite alternate;
	}
	@keyframes ring {
		to {
			background: var(--well);
		}
	}
	.head {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}
	.dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		flex: none;
	}
	.name {
		overflow-wrap: anywhere;
	}
	.pill {
		margin-left: auto;
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		border-radius: 999px;
		padding: 2px 8px;
		border: 1px solid var(--line);
		color: var(--muted);
		white-space: nowrap;
	}
	.running .pill,
	.ringing .pill {
		color: var(--gold);
		border-color: var(--gold);
	}
	.left {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 4px 10px;
	}
	.digits {
		font-family: ui-monospace, monospace;
		font-weight: 700;
		font-size: 30px;
		font-variant-numeric: tabular-nums;
	}
	.paused .digits {
		color: var(--muted);
	}
	.ringing .digits {
		color: var(--gold);
	}
	.mystery {
		height: 6px;
		border-radius: 6px;
		background: repeating-linear-gradient(90deg, var(--gold) 0 10px, var(--line) 10px 20px);
		animation: crawl 1s linear infinite;
	}
	@keyframes crawl {
		to {
			background-position: 20px 0;
		}
	}
	.buttons {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
	}
	@media (prefers-reduced-motion: reduce) {
		.tcard.ringing,
		.mystery {
			animation: none;
		}
	}
</style>
