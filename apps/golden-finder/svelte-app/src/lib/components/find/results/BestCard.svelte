<script lang="ts">
	// The pick: the biggest copy of the same picture (not a blown-up one), how much bigger it is, Save it / Show in
	// folder, Open its page, Copy link.
	import { Button, Card } from '@agoldenhub/svelte-components';
	import { copyLink, openUrl } from '#lib/links.js';
	import { type Found, fmtMP, fmtPx, fmtSize, units } from '#lib/match/index.js';
	import { find } from '../state.svelte.js';
	import { save, showSaved } from './actions.js';
	import { bestView } from './model.js';
	import { texts } from './texts.js';

	let {
		best,
		list,
		inPx,
		running
	}: { best: Found; list: readonly Found[]; inPx: number; running: boolean } = $props();

	const view = $derived(bestView(best, list, inPx, running));
	const saved = $derived(find.saved[best.url]);
	const facts = $derived(
		[
			fmtMP(best.w, best.h, units),
			fmtSize(best.bytes, units),
			best.type.toUpperCase(),
			best.host,
			view.gain ? texts.gain(view.gain) : ''
		]
			.filter(Boolean)
			.join(' · ')
	);
</script>

<Card highlighted>
	<div class="best">
		<button
			type="button"
			class="pv"
			title={texts.look}
			aria-label={texts.look}
			onclick={() => {
				find.look = best;
			}}
		>
			<img src={best.thumb} alt="" />
		</button>
		<div class="inf">
			<div class="kv">{texts.headline[view.headline]}</div>
			<div class="size">{fmtPx(best.w, best.h)}</div>
			<div class="kv">{facts}</div>
			{#if view.note}<p class="hint">{texts.bestNote[view.note]}</p>{/if}
			<div class="row">
				<Button
					variant="gold"
					disabled={!!saved || !!find.saving[best.url]}
					onclick={() => void save(best)}
				>
					{saved ? texts.saved : texts.saveIt}
				</Button>
				{#if saved}
					<Button
						variant="ghost"
						onclick={() => {
							showSaved(saved);
						}}
					>
						{texts.showFolder}
					</Button>
				{/if}
				<Button variant="ghost" onclick={() => void openUrl(best.page || best.url)}>
					{best.page ? texts.openPage : texts.open}
				</Button>
				<Button variant="ghost" onclick={() => void copyLink(best.url)}>{texts.copyLink}</Button>
			</div>
		</div>
	</div>
</Card>

<style>
	.best {
		display: flex;
		gap: 14px;
		align-items: flex-start;
	}
	.pv {
		padding: 0;
		border: 0;
		background: var(--well);
		border-radius: 8px;
		cursor: zoom-in;
	}
	img {
		display: block;
		width: 160px;
		max-height: 160px;
		object-fit: contain;
		border-radius: 8px;
	}
	.inf {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.kv {
		font-size: 0.85rem;
		color: var(--muted);
	}
	.size {
		font-size: 1.5rem;
		font-weight: 700;
		color: var(--gold);
	}
</style>
