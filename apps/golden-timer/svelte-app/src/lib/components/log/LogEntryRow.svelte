<script lang="ts">
	// One timer in the log: its category colour, name and status; when it started and ended, its length; its category
	// and note (the note only with Settings → Show notes); Run again, Archive / Restore and Delete (two taps).
	import { onDestroy } from 'svelte';
	import { Button, PressToConfirm } from '@agoldenhub/svelte-components';
	import { Timer } from '@agoldenhub/types';
	import {
		ALARM_SOURCE,
		categories,
		isDone,
		type LogEntry,
		logPrefs,
		timerLog
	} from '#lib/state/index.js';
	import {
		archiveEntry,
		deleteEntry,
		restoreEntry,
		setEntryCategory,
		setEntryNote
	} from './actions.js';
	import {
		clockEnd,
		clockLength,
		clockSetEnd,
		clockStart,
		dayText,
		estimatedEnd
	} from './format.js';
	import { overTotal } from './model.js';
	import { CONFIRM_MS, NOTE_MAX, NOTE_SAVE_MS, SAVED_SHOWN_MS } from './presets.js';
	import { texts } from './texts.js';

	interface Props {
		entry: LogEntry;
		/** in a day group: the day is in its header, not on the entry */
		grouped: boolean;
		now: number;
		/** when a running timer is due, if the timer knows */
		endsAt?: ((id: string) => number | null) | undefined;
		onrunagain?: ((entry: LogEntry) => void) | undefined;
		/** after the category or the note changed */
		onedit?: ((entry: LogEntry) => void) | undefined;
	}

	let { entry, grouped, now, endsAt, onrunagain, onedit }: Props = $props();

	const locale = texts.locale;
	const confirmDelete = new PressToConfirm(2, CONFIRM_MS);
	const noteTimer = new Timer();
	const savedTimer = new Timer();
	let pendingNote: string | null = null;
	let savedShown = $state(false);

	const done = $derived(isDone(entry));
	const due = $derived(entry.status === 'running' ? (endsAt?.(entry.id) ?? null) : null);
	const total = $derived(overTotal(entry));
	const startText = $derived(
		(grouped ? '' : `${dayText(entry.start, now, texts.time, locale)}, `) +
			clockStart(entry.start, locale)
	);
	const endText = $derived(
		entry.end === null
			? null
			: entry.status === 'completed'
				? clockSetEnd(entry.start, entry.dur, locale)
				: clockEnd(entry.end, locale)
	);
	const lengthText = $derived(
		texts.set(clockLength(entry.dur)) +
			(total !== null
				? ` · ${texts.total(clockLength(total))}`
				: entry.status !== 'completed' && entry.ran !== null
					? ` · ${texts.ran(clockLength(entry.ran))}`
					: '')
	);

	/** tells the timer the entry belongs to (it may show the name, category or note too) */
	function changed(): void {
		const after = timerLog.get(entry.id);
		if (after && onedit) onedit(after);
	}

	function pickCategory(event: Event & { currentTarget: HTMLSelectElement }): void {
		setEntryCategory(entry.id, event.currentTarget.value);
		changed();
	}

	/** writes a typed note; true when there was one */
	function flushNote(): boolean {
		if (pendingNote === null) return false;
		setEntryNote(entry.id, pendingNote);
		pendingNote = null;
		changed();
		return true;
	}

	function saveNote(): void {
		noteTimer.stop();
		if (!flushNote()) return;
		savedShown = true;
		savedTimer.start(() => {
			savedShown = false;
		}, SAVED_SHOWN_MS);
	}

	function typeNote(event: Event & { currentTarget: HTMLTextAreaElement }): void {
		pendingNote = event.currentTarget.value;
		noteTimer.start(saveNote, NOTE_SAVE_MS);
	}

	function remove(): void {
		if (confirmDelete.press()) deleteEntry(entry.id);
	}

	onDestroy(() => {
		noteTimer.stop();
		flushNote();
		savedTimer.stop();
		confirmDelete.disarm();
	});
</script>

<li class="entry">
	<div class="top">
		<span class="dot" style:background={categories.color(entry.cat)} aria-hidden="true"></span>
		<b class="name">{entry.label}</b>
		<span class={['pill', entry.status]}>{texts.status[entry.status]}</span>
	</div>
	<div class="meta">
		<span>{texts.started} <b>{startText}</b></span>
		{#if endText !== null}
			<span>{texts.ended[entry.status]} <b>{endText}</b></span>
		{:else}
			<span><b>{texts.ended[entry.status]}</b></span>
			{#if due !== null}
				<span>
					{texts.estDone}
					<b>{estimatedEnd(entry.start, entry.dur, entry.pausedMs, due, locale)}</b>
				</span>
			{/if}
		{/if}
		<span>{lengthText}</span>
	</div>
	<div class={['controls', logPrefs.notes && 'with-note']}>
		<select
			value={categories.byId(entry.cat).id}
			aria-label={texts.categoryFor(entry.label)}
			onchange={pickCategory}
		>
			{#each categories.list as category (category.id)}
				<option value={category.id}>{category.name}</option>
			{/each}
		</select>
		{#if logPrefs.notes}
			<textarea
				rows="1"
				maxlength={NOTE_MAX}
				placeholder={texts.notePlaceholder}
				aria-label={texts.noteFor(entry.label)}
				value={entry.notes}
				oninput={typeNote}
				onblur={saveNote}></textarea>
		{/if}
	</div>
	<div class="actions">
		{#if onrunagain && entry.src !== ALARM_SOURCE}
			<Button
				size="small"
				onclick={() => {
					onrunagain(entry);
				}}
			>
				{texts.runAgain}
			</Button>
		{/if}
		{#if done}
			{#if entry.archived}
				<Button
					size="small"
					onclick={() => {
						restoreEntry(entry.id);
					}}
				>
					{texts.restore}
				</Button>
			{:else}
				<Button
					size="small"
					onclick={() => {
						archiveEntry(entry.id);
					}}
				>
					{texts.archive}
				</Button>
			{/if}
			<Button
				size="small"
				variant="danger"
				class={confirmDelete.isArmed ? 'armed' : undefined}
				onclick={remove}
			>
				{confirmDelete.isArmed ? texts.tapAgain : texts.delete}
			</Button>
		{/if}
		{#if savedShown}<span class="saved small muted" role="status">{texts.saved}</span>{/if}
	</div>
</li>

<style>
	.entry {
		padding: 12px 0;
		border-top: 1px solid var(--line);
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-width: 0;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}
	.name {
		overflow-wrap: anywhere;
	}
	.dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		flex: none;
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
	.pill.completed {
		color: var(--ok);
		border-color: var(--ok);
	}
	.pill.cancelled,
	.pill.missed {
		color: var(--bad);
		border-color: var(--bad);
	}
	.pill.running {
		color: var(--gold);
		border-color: var(--gold);
	}
	.meta {
		display: flex;
		flex-wrap: wrap;
		gap: 2px 14px;
		font-size: 13px;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
	.meta b {
		color: var(--text);
		font-weight: 600;
	}
	.controls {
		display: grid;
		grid-template-columns: minmax(0, 200px);
		gap: 8px;
		align-items: start;
	}
	.controls.with-note {
		grid-template-columns: minmax(0, 150px) minmax(0, 1fr);
	}
	@media (max-width: 520px) {
		.controls.with-note {
			grid-template-columns: 1fr;
		}
	}
	select,
	textarea {
		font: inherit;
		font-size: 13px;
		color: var(--text);
		background: var(--card2);
		border: 1px solid var(--line);
		border-radius: 8px;
		padding: 6px 8px;
		min-width: 0;
	}
	textarea {
		font-size: 14px;
		min-height: 34px;
		resize: vertical;
		field-sizing: content;
	}
	.actions {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		align-items: center;
	}
	.actions :global(.armed) {
		background: var(--bad);
		border-color: var(--bad);
		color: var(--card);
	}
</style>
