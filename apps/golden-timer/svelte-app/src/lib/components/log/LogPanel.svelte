<script lang="ts">
	// "Timer log": Log / Archive, four stats, the filters, the buttons over the list, the entries newest first (50 at a
	// time, grouped by day when Settings says so), and the two charts. The page's one clock brings the times up to date
	// every minute while this panel is on the page.
	import { onDestroy } from 'svelte';
	import { Button, Card, PressToConfirm, SegmentedControl } from '@agoldenhub/svelte-components';
	import { categories, clock, type LogEntry, logPrefs, timerLog } from '#lib/state/index.js';
	import { archiveAllFinished, deleteArchived, logCsv } from './actions.js';
	import CategoryFilter from './CategoryFilter.svelte';
	import DayChart from './DayChart.svelte';
	import DayHeader from './DayHeader.svelte';
	import { dayStart, hum, weekStart } from './format.js';
	import LogEntryRow from './LogEntryRow.svelte';
	import { logView } from './logView.svelte.js';
	import { filterLog, knownCats, logRows, logStats, untilMidnight, viewCounts } from './model.js';
	import PieChart from './PieChart.svelte';
	import {
		ARCHIVE_CHECK_MS,
		CONFIRM_MS,
		LOG_VIEWS,
		type LogView,
		STATUS_FILTERS,
		type StatusFilter
	} from './presets.js';
	import { texts } from './texts.js';

	interface Props {
		/** when a running timer is due, if its timer knows (shows "Est. done") */
		endsAt?: (id: string) => number | null;
		/** "Run again" on an entry (the button shows only with this) */
		onrunagain?: (entry: LogEntry) => void;
		/** an entry's category or note changed in the log */
		onedit?: (entry: LogEntry) => void;
	}

	let { endsAt, onrunagain, onedit }: Props = $props();

	const HOLDER = 'timer-log';
	$effect(() => {
		clock.hold(HOLDER, true, ARCHIVE_CHECK_MS);
		return () => {
			clock.hold(HOLDER, false);
		};
	});

	const confirmClear = new PressToConfirm(2, CONFIRM_MS);
	onDestroy(() => {
		confirmClear.disarm();
	});

	let csv = $state<string | null>(null);

	/** the time to the minute: lists and charts follow it, not every tick of a countdown */
	const now = $derived(Math.floor(clock.now / ARCHIVE_CHECK_MS) * ARCHIVE_CHECK_MS);
	const nameOf = (cat: string): string => categories.byId(cat).name;
	const cats = $derived(knownCats(logView.cats, categories.list));
	const counts = $derived(viewCounts(timerLog.entries));
	const views = $derived(
		LOG_VIEWS.map((value) => ({ value, label: texts.view(value, counts[value]) }))
	);
	const stats = $derived(logStats(timerLog.entries, cats, dayStart(now), weekStart(now)));
	const list = $derived(
		filterLog(
			timerLog.entries,
			{ view: logView.view, query: logView.query, cats, status: logView.status },
			nameOf
		)
	);
	const rows = $derived(logRows(list, logView.shown, logPrefs.groupDay, logView.collapsed));
	const empty = $derived(
		!timerLog.entries.length
			? texts.emptyLog
			: logView.view === 'archive' && !counts.archive
				? texts.emptyArchive
				: texts.noMatch
	);
	const archiveView = $derived(logView.view === 'archive');

	const runAgain = $derived(
		onrunagain
			? (entry: LogEntry) => {
					onrunagain(entry);
					logView.say(texts.startedAgain(entry.label));
				}
			: undefined
	);

	function clearArchive(): void {
		if (confirmClear.press()) deleteArchived();
	}

	function showCsv(): void {
		csv = logCsv();
		logView.say(texts.csvHint);
	}

	function selectAll(box: HTMLTextAreaElement): void {
		box.focus();
		box.select();
	}

	const isStatus = (value: string): value is StatusFilter =>
		STATUS_FILTERS.some((s) => s === value);
</script>

<Card aria-labelledby="log-title">
	<div class="head">
		<h2 id="log-title">{texts.title}</h2>
		<SegmentedControl
			options={views}
			value={logView.view}
			label={texts.viewLabel}
			onselect={(view: LogView) => {
				logView.setView(view);
			}}
		/>
	</div>
	<dl class="stats">
		<div>
			<dt class="label">{texts.today}</dt>
			<dd>{stats.today ? hum(stats.today, texts.time) : texts.none}</dd>
		</div>
		<div>
			<dt class="label">{texts.thisWeek}</dt>
			<dd>{stats.week ? hum(stats.week, texts.time) : texts.none}</dd>
		</div>
		<div>
			<dt class="label">{texts.timersThisWeek}</dt>
			<dd>{stats.weekCount}</dd>
		</div>
		<div>
			<dt class="label">{texts.topCategory}</dt>
			<dd>{stats.top === null ? texts.none : nameOf(stats.top)}</dd>
		</div>
	</dl>
	<div class="filters">
		<input
			type="search"
			placeholder={texts.search}
			aria-label={texts.searchLabel}
			value={logView.query}
			oninput={(event) => {
				logView.setQuery(event.currentTarget.value);
			}}
		/>
		<CategoryFilter />
		<select
			aria-label={texts.statusFilter}
			value={logView.status}
			onchange={(event) => {
				const value = event.currentTarget.value;
				if (isStatus(value)) logView.setStatus(value);
			}}
		>
			{#each STATUS_FILTERS as status (status)}
				<option value={status}>{texts.statusOption[status]}</option>
			{/each}
		</select>
	</div>
	<div class="buttons">
		{#if !archiveView}
			<Button size="small" onclick={archiveAllFinished}>{texts.archiveAll}</Button>
		{/if}
		<Button size="small" onclick={showCsv}>{texts.copyCsv}</Button>
		{#if archiveView && counts.archive}
			<Button
				size="small"
				variant="danger"
				class={confirmClear.isArmed ? 'armed' : undefined}
				onclick={clearArchive}
			>
				{confirmClear.isArmed ? texts.tapToDelete : texts.deleteArchived}
			</Button>
		{/if}
		<span class="small muted" aria-live="polite">{logView.message}</span>
	</div>
	{#if !archiveView}
		<p class="small muted hint">{texts.midnightHint(hum(untilMidnight(clock.now), texts.time))}</p>
	{/if}
	{#if csv !== null}
		<textarea class="csv" readonly aria-label={texts.csvLabel} value={csv} {@attach selectAll}
		></textarea>
		<Button
			variant="mini"
			onclick={() => {
				csv = null;
			}}
		>
			{texts.hideCsv}
		</Button>
	{/if}
	{#if list.length}
		<ol>
			{#each rows as row (row.kind === 'day' ? `day:${row.key}` : row.entry.id)}
				{#if row.kind === 'day'}
					<DayHeader
						dayKey={row.key}
						start={row.start}
						count={row.count}
						ran={row.ran}
						open={row.open}
					/>
				{:else}
					<LogEntryRow
						entry={row.entry}
						grouped={logPrefs.groupDay}
						{now}
						{endsAt}
						onrunagain={runAgain}
						{onedit}
					/>
				{/if}
			{/each}
		</ol>
		{#if list.length > logView.shown}
			<Button
				onclick={() => {
					logView.more();
				}}
			>
				{texts.showMore(list.length - logView.shown)}
			</Button>
		{/if}
	{:else}
		<p class="muted empty">{empty}</p>
	{/if}
	<PieChart {now} />
	<DayChart {now} />
</Card>

<style>
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
		margin-bottom: 12px;
	}
	h2 {
		font-size: 17px;
		margin: 0;
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 10px;
		margin: 0 0 12px;
	}
	@media (max-width: 520px) {
		.stats {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	dd {
		margin: 2px 0 0;
		font-size: 18px;
		font-weight: 700;
		overflow-wrap: anywhere;
	}
	.filters {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr);
		gap: 8px;
	}
	@media (max-width: 520px) {
		.filters {
			grid-template-columns: 1fr 1fr;
		}
		.filters input {
			grid-column: 1 / -1;
		}
	}
	input,
	select,
	.csv {
		font: inherit;
		color: var(--text);
		background: var(--card2);
		border: 1px solid var(--line);
		border-radius: 8px;
		padding: 8px 10px;
		min-width: 0;
	}
	.buttons {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		margin-top: 10px;
	}
	.buttons :global(.armed) {
		background: var(--bad);
		border-color: var(--bad);
		color: var(--card);
	}
	.hint {
		margin: 8px 0 0;
	}
	.csv {
		display: block;
		width: 100%;
		min-height: 120px;
		margin-top: 8px;
		font-family: ui-monospace, monospace;
		font-size: 12px;
	}
	ol {
		list-style: none;
		margin: 8px 0 0;
		padding: 0;
		display: flex;
		flex-direction: column;
	}
	ol > :global(li:first-child) {
		border-top: 0;
	}
	ol > :global(.day + .entry) {
		border-top: 0;
	}
	.empty {
		margin: 12px 0 0;
		font-size: 14px;
	}
</style>
