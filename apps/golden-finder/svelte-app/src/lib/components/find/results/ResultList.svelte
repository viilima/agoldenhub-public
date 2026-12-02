<script lang="ts">
	// Every copy found, in the order chosen (biggest first, or closest match first): its size and file, where it was
	// found, its tags, Save / Open (its page) / Link. The pick is marked.
	import { Button } from '@agoldenhub/svelte-components';
	import { copyLink, openUrl } from '#lib/links.js';
	import { type Found, fmtMP, fmtPx, fmtSize, units } from '#lib/match/index.js';
	import { find } from '../state.svelte.js';
	import { texts as searchTexts } from '../search/texts.js';
	import { save, toggleSort } from './actions.js';
	import { KIND_TONE } from './data.js';
	import { sizeTag } from './model.js';
	import { texts } from './texts.js';

	let {
		list,
		best,
		inPx,
		sort
	}: { list: readonly Found[]; best: Found | null; inPx: number; sort: 'size' | 'match' } =
		$props();

	/** a button's accessible name: its word, then which copy */
	const about = (word: string, r: Found): string => texts.about(word, fmtPx(r.w, r.h), r.host);
	const facts = (r: Found): string =>
		[fmtMP(r.w, r.h, units), fmtSize(r.bytes, units), r.type.toUpperCase()]
			.filter(Boolean)
			.join(' · ');
</script>

<h2>
	<span>{searchTexts.copies(list.length)}</span>
	<Button variant="link" title={texts.sortTitle} onclick={toggleSort}>
		{sort === 'match' ? texts.sortMatch : texts.sortSize}
	</Button>
</h2>
<ul>
	{#each list as r (`${r.url}|${r.w}x${r.h}|${r.bytes}`)}
		{@const tag = sizeTag(r, inPx)}
		<li class={{ top: r === best }}>
			<button
				type="button"
				class="pv"
				title={texts.look}
				aria-label={about(texts.look, r)}
				onclick={() => {
					find.look = r;
				}}
			>
				<img src={r.thumb} alt="" loading="lazy" />
			</button>
			<div class="b">
				<div class="sz">{fmtPx(r.w, r.h)} <small>{facts(r)}</small></div>
				<div class="ho" title={r.url}>{r.host}{r.from ? ` · ${texts.via(r.from)}` : ''}</div>
				<div class="tags">
					<span class={['tag', { gold: tag.key === 'times' || tag.key === 'more' }]}>
						{texts.tag(tag)}
					</span>
					<span class={['tag', KIND_TONE[r.kind]]}>{texts.kinds[r.kind]}</span>
					{#if r.soft}<span class="tag warn" title={texts.enlargedTitle}>
							{texts.enlargedTag}
						</span>{/if}
				</div>
				<div class="row">
					<Button
						size="small"
						variant={r === best ? 'gold' : 'ghost'}
						disabled={!!find.saved[r.url] || !!find.saving[r.url]}
						aria-label={about(find.saved[r.url] ? texts.saved : texts.save, r)}
						onclick={() => void save(r)}
					>
						{find.saved[r.url] ? texts.saved : texts.save}
					</Button>
					<Button
						size="small"
						variant="ghost"
						title={r.page || r.url}
						aria-label={about(r.page ? texts.page : texts.open, r)}
						onclick={() => void openUrl(r.page || r.url)}
					>
						{r.page ? texts.page : texts.open}
					</Button>
					<Button
						size="small"
						variant="ghost"
						title={texts.linkTitle}
						aria-label={about(texts.link, r)}
						onclick={() => void copyLink(r.url)}
					>
						{texts.link}
					</Button>
				</div>
			</div>
		</li>
	{/each}
</ul>

<style>
	h2 {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		margin: 6px 0 0;
		font-size: 1rem;
	}
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
		gap: 10px;
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li {
		display: flex;
		gap: 10px;
		padding: 10px;
		border: 1px solid var(--line);
		border-radius: 12px;
		background: var(--card);
	}
	.top {
		border-color: var(--gold);
	}
	.pv {
		flex: none;
		padding: 0;
		border: 0;
		background: var(--well);
		border-radius: 8px;
		cursor: zoom-in;
	}
	img {
		display: block;
		width: 96px;
		height: 96px;
		object-fit: contain;
		border-radius: 8px;
	}
	.b {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.sz {
		font-weight: 700;
	}
	small,
	.ho {
		font-size: 0.8rem;
		font-weight: 400;
		color: var(--muted);
	}
	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		margin-top: 4px;
	}
	.tag {
		padding: 1px 7px;
		border: 1px solid var(--line);
		border-radius: 8px;
		font-size: 0.75rem;
		color: var(--muted);
	}
	.gold {
		border-color: var(--gold-line);
		color: var(--gold);
	}
	.ok {
		color: var(--ok);
	}
	.warn {
		color: var(--warn);
	}
	.row {
		margin: 6px 0 0;
	}
</style>
