<script lang="ts">
	// The History tab: the searches kept (newest first) with the biggest copy each found, Open / Link / ✕, Clear. Off:
	// says nothing is kept, with the way to Settings.
	import { Button, Card } from '@agoldenhub/svelte-components';
	import { copyLink, openUrl } from '#lib/links.js';
	import { fmtPx } from '#lib/match/index.js';
	import { options } from '#lib/components/options/index.js';
	import { tabs } from '#lib/state/index.js';
	import { history } from './history.svelte.js';
	import { texts } from './texts.js';

	const when = (at: number): string => new Date(at).toLocaleString();
	const list = $derived(options.current.hist ? history.list : []);
</script>

<Card>
	{#if !options.current.hist}
		<p class="hint">{texts.off}</p>
		<Button
			size="small"
			variant="ghost"
			onclick={() => {
				tabs.show('set');
			}}
		>
			{texts.openSettings}
		</Button>
	{:else if !list.length}
		<p class="hint">{texts.empty}</p>
	{:else}
		<ul>
			{#each list as entry (entry.at)}
				<li>
					{#if entry.thumb}<img src={entry.thumb} alt="" />{/if}
					<div class="t">
						{fmtPx(entry.w, entry.h)} → {entry.best
							? fmtPx(entry.best.w, entry.best.h)
							: texts.nothingBigger}
						<small>
							{when(entry.at)}{#if entry.best}
								· {entry.best.host}{/if} · {texts.found(entry.n)}
						</small>
					</div>
					{#if entry.best}
						{@const best = entry.best}
						<Button
							size="small"
							variant="ghost"
							onclick={() => void openUrl(best.page || best.url)}
						>
							{texts.open}
						</Button>
						<Button size="small" variant="ghost" onclick={() => void copyLink(best.url)}>
							{texts.link}
						</Button>
					{/if}
					<Button
						size="small"
						variant="ghost"
						title={texts.remove}
						aria-label={texts.remove}
						onclick={() => {
							history.remove(entry.at);
						}}
					>
						✕
					</Button>
				</li>
			{/each}
		</ul>
		<div class="row end">
			<Button
				size="small"
				variant="ghost"
				onclick={() => {
					history.clear();
				}}
			>
				{texts.clear}
			</Button>
		</div>
	{/if}
</Card>

<style>
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 0;
		border-bottom: 1px solid var(--line);
	}
	img {
		width: 56px;
		height: 56px;
		object-fit: cover;
		border-radius: 6px;
	}
	.t {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	small {
		display: block;
		color: var(--dim);
	}
	.end {
		justify-content: flex-end;
	}
</style>
