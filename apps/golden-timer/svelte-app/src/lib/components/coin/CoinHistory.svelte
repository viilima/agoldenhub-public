<script lang="ts">
	// "Last 10 flips & rolls": newest first, each with its clock time and how long ago. The page's one clock brings every
	// "ago" up to date every AGO_REFRESH_MS while this list is on the page and the page shows.
	import { Card } from '@agoldenhub/svelte-components';
	import { clock } from '#lib/state/index.js';
	import { coin } from './coin.svelte.js';
	import { agoText, clockText, entryKey, isRoll } from './model.js';
	import { AGO_REFRESH_MS } from './presets.js';
	import { chipLetter, texts } from './texts.js';

	const HOLDER = 'coin-history';

	$effect(() => {
		clock.hold(HOLDER, true, AGO_REFRESH_MS);
		return () => {
			clock.hold(HOLDER, false);
		};
	});

	// a flip newer than the last tick is "just now", not in the future
	const shownNow = $derived(Math.max(clock.now, coin.recent[0]?.t ?? 0));
</script>

<Card aria-labelledby="coin-history-title">
	<h2 id="coin-history-title">{texts.historyTitle}</h2>
	{#if coin.recent.length}
		<ol>
			{#each coin.recent as entry (entryKey(entry))}
				<li>
					{#if isRoll(entry)}
						<span
							class={['chip', 'die', entry.hit && 'hit']}
							title={texts.rolledOn(entry.d, entry.n)}
						>
							{entry.n}
						</span>
					{:else}
						<span class={['chip', entry.r === 'H' ? 'heads' : 'tails']} title={texts.side[entry.r]}>
							{chipLetter(entry.r)}
						</span>
					{/if}
					<span class="when">
						{#if isRoll(entry)}<span class="size">{texts.die(entry.d)}</span>{/if}
						{clockText(entry.t, shownNow, texts.locale)}
						{#if entry.timer}<span class="tag">{texts.timerStarted}</span>{/if}
					</span>
					<span class="ago">{agoText(entry.t, shownNow, texts.ago)}</span>
				</li>
			{/each}
		</ol>
	{:else}
		<p class="empty">{texts.historyEmpty}</p>
	{/if}
</Card>

<style>
	h2 {
		font-size: 17px;
		margin: 0 0 10px;
	}
	ol {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
	}
	li {
		display: grid;
		grid-template-columns: 24px 1fr auto;
		align-items: center;
		gap: 10px;
		padding: 6px 0;
		border-top: 1px solid var(--line);
		font-size: 14px;
	}
	li:first-child {
		border-top: 0;
	}
	@media (min-width: 761px) {
		ol {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			column-gap: 28px;
		}
		li:nth-child(2) {
			border-top: 0;
		}
	}
	.chip {
		width: 24px;
		height: 24px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		font-size: 11px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		border: 2px solid var(--gold);
		color: var(--gold);
	}
	.chip.heads,
	.chip.die.hit {
		background: var(--gold);
		color: var(--ink);
	}
	.chip.die {
		border-radius: 6px;
	}
	.when {
		font-variant-numeric: tabular-nums;
		min-width: 0;
	}
	.size {
		color: var(--muted);
		margin-right: 8px;
		font-size: 12px;
	}
	.tag {
		display: inline-block;
		margin-left: 8px;
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.04em;
		color: var(--gold);
		border: 1px solid var(--gold);
		border-radius: 999px;
		padding: 1px 7px;
	}
	.ago {
		color: var(--muted);
		font-size: 13px;
		text-align: right;
		white-space: nowrap;
	}
	.empty {
		margin: 0;
		color: var(--muted);
		font-size: 14px;
	}
</style>
