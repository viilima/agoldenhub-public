<script lang="ts">
	// A day's header in the grouped log: its name (or date), how many timers and how long; a tap folds the day away or
	// opens it again; Rename gives it a name (Enter or leaving the field keeps it, Escape doesn't, empty takes it away).
	import { Button } from '@agoldenhub/svelte-components';
	import { hum, longDate } from './format.js';
	import { logView } from './logView.svelte.js';
	import { DAY_NAME_MAX } from './presets.js';
	import { texts } from './texts.js';

	interface Props {
		dayKey: string;
		/** a time on that day */
		start: number;
		count: number;
		ran: number;
		open: boolean;
	}

	let { dayKey, start, count, ran, open }: Props = $props();

	let editing = $state(false);
	let toggle = $state<HTMLButtonElement>();

	const name = $derived(logView.dayNames[dayKey] ?? '');
	const date = $derived(longDate(start, texts.locale));
	const summary = $derived(texts.timersN(count) + (ran ? ` · ${hum(ran, texts.time)}` : ''));

	function finish(input: HTMLInputElement, keep: boolean): void {
		if (!editing) return;
		editing = false;
		if (keep) logView.nameDay(dayKey, input.value);
	}

	function key(event: KeyboardEvent & { currentTarget: HTMLInputElement }): void {
		if (event.key === 'Enter') {
			event.preventDefault();
			finish(event.currentTarget, true);
		} else if (event.key === 'Escape') {
			event.preventDefault();
			finish(event.currentTarget, false);
		} else return;
		toggle?.focus();
	}

	function focusAll(input: HTMLInputElement): void {
		input.focus();
		input.select();
	}
</script>

<li class="day">
	{#if editing}
		<input
			type="text"
			maxlength={DAY_NAME_MAX}
			aria-label={texts.dayName}
			placeholder={texts.dayNamePlaceholder}
			value={name}
			onkeydown={key}
			onblur={(event) => {
				finish(event.currentTarget, true);
			}}
			{@attach focusAll}
		/>
	{/if}
	<button
		type="button"
		class="toggle"
		aria-expanded={open}
		hidden={editing}
		bind:this={toggle}
		onclick={() => {
			logView.toggleDay(dayKey);
		}}
	>
		<span class="name">
			{#if name}{name}<small>{date}</small>{:else}{date}{/if}
		</span>
		<span class="sum">{summary}</span>
		<span class="chev" aria-hidden="true">▾</span>
	</button>
	{#if !editing}
		<Button
			variant="mini"
			aria-label={texts.renameDay}
			onclick={() => {
				editing = true;
			}}
		>
			{texts.rename}
		</Button>
	{/if}
</li>

<style>
	.day {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 14px 0 8px;
		border-top: 1px solid var(--line);
	}
	.day:first-child {
		border-top: 0;
		padding-top: 4px;
	}
	.toggle {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 4px 10px;
		font: inherit;
		color: inherit;
		background: none;
		border: 0;
		padding: 0;
		text-align: left;
		cursor: pointer;
	}
	.toggle:focus-visible {
		outline: 2px solid var(--gold);
		outline-offset: 2px;
		border-radius: 6px;
	}
	.name {
		flex: 1;
		min-width: 0;
		font-weight: 700;
		color: var(--gold);
		font-size: 15px;
		overflow-wrap: anywhere;
	}
	.name small {
		display: block;
		font-size: 12px;
		font-weight: 500;
		color: var(--muted);
	}
	.sum {
		font-size: 13px;
		color: var(--muted);
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.chev {
		color: var(--muted);
		transition: transform 0.15s;
	}
	.toggle[aria-expanded='false'] .chev {
		transform: rotate(-90deg);
	}
	input {
		flex: 1;
		min-width: 0;
		font: inherit;
		font-size: 14px;
		padding: 6px 10px;
		color: var(--text);
		background: var(--card2);
		border: 1px solid var(--line);
		border-radius: 8px;
	}
	@media (prefers-reduced-motion: reduce) {
		.chev {
			transition: none;
		}
	}
</style>
