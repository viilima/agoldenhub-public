<script lang="ts">
	// "Alarms": a time, an optional name and the days it repeats on (none: it rings once), Add alarm, and every alarm
	// with its switch and Delete. A switched-on alarm counts down in the Running card. `warning`: what App puts above
	// the form (the host's "notifications are off").
	import type { Snippet } from 'svelte';
	import { Button, Card } from '@agoldenhub/svelte-components';
	import AlarmRow from './AlarmRow.svelte';
	import { alarms } from './alarms.svelte.js';
	import { DAY_ORDER, NAME_MAX } from './presets.js';
	import { texts } from './texts.js';

	let { warning }: { warning?: Snippet } = $props();
</script>

<Card aria-labelledby="alarms-title">
	<h2 id="alarms-title">{texts.title}</h2>
	{@render warning?.()}
	<div class="form">
		<div class="inputs">
			<input class="time" type="time" aria-label={texts.time} bind:value={alarms.time} />
			<input
				class="name"
				type="text"
				maxlength={NAME_MAX}
				placeholder={texts.namePlaceholder}
				aria-label={texts.name}
				bind:value={alarms.name}
			/>
		</div>
		<div class="days" role="group" aria-label={texts.repeatOn}>
			{#each DAY_ORDER as day (day)}
				<button
					type="button"
					class={{ on: alarms.days.includes(day) }}
					aria-pressed={alarms.days.includes(day)}
					onclick={() => {
						alarms.toggleDay(day);
					}}
				>
					{texts.days[day]}
				</button>
			{/each}
		</div>
		<p class="muted small hint">{texts.hint}</p>
		<div>
			<Button
				variant="gold"
				onclick={() => {
					alarms.add();
				}}
			>
				{texts.add}
			</Button>
		</div>
		<p class="bad small err" aria-live="polite">{alarms.error ? texts.errors[alarms.error] : ''}</p>
	</div>
	{#if alarms.sorted.length}
		<ul>
			{#each alarms.sorted as alarm (alarm.id)}
				<AlarmRow {alarm} />
			{/each}
		</ul>
	{:else}
		<p class="muted small empty">{texts.empty}</p>
	{/if}
</Card>

<style>
	h2 {
		font-size: 17px;
		margin: 0 0 12px;
	}
	.form {
		display: flex;
		flex-direction: column;
		gap: 10px;
		margin-bottom: 8px;
	}
	.inputs {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	input {
		font: inherit;
		padding: 7px 8px;
		border-radius: 8px;
		border: 1px solid var(--line);
		background: var(--card2);
		color: var(--text);
		min-width: 0;
	}
	.time {
		flex: none;
		font-size: 20px;
		font-weight: 700;
		padding: 6px 10px;
	}
	.name {
		flex: 1 1 140px;
	}
	.days {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.days button {
		font: inherit;
		font-size: 13px;
		font-weight: 600;
		padding: 6px 10px;
		border-radius: 9px;
		border: 1px solid var(--line);
		background: var(--card2);
		color: var(--text);
		cursor: pointer;
	}
	.days button.on {
		background: var(--gold);
		border-color: var(--gold);
		color: var(--ink);
	}
	.days button:focus-visible {
		outline: 2px solid var(--gold);
		outline-offset: 2px;
	}
	ul {
		margin: 0;
		padding: 0;
	}
	.hint,
	.err,
	.empty {
		margin: 0;
	}
	.err:empty {
		display: none;
	}
</style>
