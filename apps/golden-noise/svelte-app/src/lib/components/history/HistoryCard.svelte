<script lang="ts">
	// History: every sound settled on, newest first; ★ keeps one for good. Click one to load it.
	import { Button, Card, SegmentedControl } from '@agoldenhub/svelte-components';
	import { whileVisible } from '@agoldenhub/page';
	import { onMount } from 'svelte';
	import { soundTexts } from '#lib/components/sound/data.js';
	import { sound } from '#lib/state/index.js';
	import { clearOthers, load, remove } from './actions.js';
	import { history } from './history.svelte.js';
	import { ago, describe, paramsOf, signature } from './model.js';
	import { NAME_MAX, REDRAW_MS, type HistoryView } from './presets.js';
	import type { HistoryEntry } from './saved.js';
	import { texts } from './texts.js';

	let now = $state(Date.now());
	// "5 min ago" moves on while the page shows, and catches up when it shows again
	onMount(() => whileVisible(REDRAW_MS, () => (now = Date.now()), { onShow: true }));

	const current = $derived(signature(sound.params));
	const shown = $derived(history.view === 'fav' ? history.list.filter((e) => e.fav) : history.list);
	const favorites = $derived(history.list.filter((e) => e.fav).length);
	const views = [
		{ value: 'all', label: texts.all },
		{ value: 'fav', label: texts.favorites }
	] as const;
	let renaming = $state<string | null>(null);

	function when(entry: HistoryEntry): string {
		const a = ago(entry.t, now);
		if (a.unit === 'now') return texts.justNow;
		if (a.unit === 'date') return new Date(a.at).toLocaleDateString();
		return a.unit === 'min' ? texts.minAgo(a.n) : texts.hAgo(a.n);
	}

	function finishRename(entry: HistoryEntry, input: HTMLInputElement, keep: boolean): void {
		if (keep) history.rename(entry.id, input.value);
		renaming = null;
	}
</script>

<Card>
	<h2 class="sec">
		{texts.heading}
		<span class="what">
			{history.list.length ? `${history.list.length}${favorites ? ` · ${favorites} ★` : ''}` : ''}
		</span>
	</h2>
	<SegmentedControl
		label={texts.heading}
		variant="wide"
		options={views}
		value={history.view}
		onselect={(view: HistoryView) => {
			history.setView(view);
		}}
	/>
	<ul>
		{#each shown as entry (entry.id)}
			{@const description = describe(paramsOf(entry), texts.parts, soundTexts.grains)}
			<li class:current={signature(entry.p) === current} title={description}>
				<button
					type="button"
					class="fav"
					class:on={entry.fav}
					aria-pressed={entry.fav}
					title={entry.fav ? texts.unfavorite : texts.favorite}
					aria-label={entry.fav ? texts.unfavorite : texts.favorite}
					onclick={() => {
						history.toggleFavorite(entry.id);
					}}
				>
					{entry.fav ? '★' : '☆'}
				</button>
				{#if renaming === entry.id}
					<input
						class="name-edit"
						value={entry.name}
						maxlength={NAME_MAX}
						aria-label={texts.rename}
						{@attach (input: HTMLInputElement) => {
							input.focus();
							input.select();
						}}
						onkeydown={(event) => {
							if (event.key === 'Enter') finishRename(entry, event.currentTarget, true);
							else if (event.key === 'Escape') finishRename(entry, event.currentTarget, false);
						}}
						onblur={(event) => {
							if (renaming === entry.id) finishRename(entry, event.currentTarget, true);
						}}
					/>
				{:else}
					<button
						type="button"
						class="pick"
						onclick={() => {
							load(entry.id);
						}}
					>
						<span class="n">{entry.name}</span>
						<small>{description} · {when(entry)}</small>
					</button>
				{/if}
				<button
					type="button"
					class="icon"
					title={texts.rename}
					aria-label={texts.rename}
					onclick={() => {
						renaming = entry.id;
					}}
				>
					✎
				</button>
				<button
					type="button"
					class="icon"
					title={texts.remove}
					aria-label={texts.remove}
					onclick={() => {
						remove(entry.id);
					}}
				>
					🗑
				</button>
			</li>
		{:else}
			<li class="empty">
				<p class="hint">{history.view === 'fav' ? texts.emptyFav : texts.emptyAll}</p>
			</li>
		{/each}
	</ul>
	<p class="hint">{texts.hint}</p>
	<div class="row end">
		<Button onclick={clearOthers}>{texts.clear}</Button>
	</div>
</Card>

<style>
	ul {
		list-style: none;
		margin: 10px 0 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 6px;
		max-height: 22rem;
		overflow-y: auto;
	}
	li {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 4px 6px;
		border: 1px solid var(--line);
		border-radius: 10px;
		background: var(--card2);
		font-size: 0.88rem;
	}
	li.current {
		border-color: var(--gold);
	}
	li.empty {
		border: 0;
		background: none;
	}
	button {
		font: inherit;
		color: inherit;
		background: none;
		border: 0;
		cursor: pointer;
	}
	.fav {
		font-size: 1.1rem;
		color: var(--muted);
	}
	.fav.on {
		color: var(--gold);
	}
	.pick {
		flex: 1;
		min-width: 0;
		text-align: left;
		display: flex;
		flex-direction: column;
	}
	.n,
	small {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	small {
		color: var(--dim);
	}
	.icon {
		opacity: 0.7;
	}
	.name-edit {
		flex: 1;
		min-width: 0;
		font: inherit;
		color: var(--text);
		background: var(--bg);
		border: 1px solid var(--gold);
		border-radius: 6px;
		padding: 2px 6px;
	}
	.end {
		justify-content: flex-end;
	}
</style>
