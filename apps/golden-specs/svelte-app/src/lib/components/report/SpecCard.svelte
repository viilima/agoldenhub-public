<script lang="ts">
	// One section of the report: its heading, then each part with its fields and a link to it (its maker's site, or a
	// web search).
	import { Button } from '@agoldenhub/svelte-components';
	import type { Section } from '#lib/contract/index.js';
	import { openLink } from './actions.js';
	import Icon from './Icon.svelte';
	import { linkable, partLink } from './model.js';
	import { texts } from './texts.js';

	let { section }: { section: Section } = $props();
</script>

<section class="spec">
	<h2><Icon name={section.icon} /><span>{section.title}</span></h2>
	{#each section.parts as part, i (i)}
		<div class="part">
			<div class="pn">
				<b>{part.name}</b>
				{#if linkable(section.id, part)}
					{@const link = partLink(part)}
					<Button
						variant="link"
						class="lk"
						title={link.maker ? texts.makerTitle(link.maker) : texts.searchTitle}
						onclick={() => {
							openLink(link.url);
						}}
					>
						{link.maker ? texts.makerLink(link.maker) : texts.search}
					</Button>
				{/if}
			</div>
			{#if part.fields.length}
				<dl>
					{#each part.fields as [label, value], j (j)}
						<dt>{label}</dt>
						<dd>{value}</dd>
					{/each}
				</dl>
			{/if}
		</div>
	{/each}
</section>

<style>
	.spec {
		background: var(--card);
		border: 1px solid var(--line);
		border-radius: 16px;
		padding: 14px 16px;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	h2 {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0 0 8px;
		font-size: 0.8rem;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--gold);
	}
	.part + .part {
		border-top: 1px solid var(--line);
		margin-top: 10px;
		padding-top: 10px;
	}
	.pn {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 10px;
	}
	.pn :global(.lk) {
		font-size: 0.82rem;
	}
	dl {
		display: grid;
		grid-template-columns: minmax(7em, max-content) 1fr;
		gap: 3px 12px;
		margin: 6px 0 0;
		font-size: 0.9rem;
	}
	dt {
		color: var(--muted);
	}
	dd {
		margin: 0;
		user-select: text;
	}
</style>
