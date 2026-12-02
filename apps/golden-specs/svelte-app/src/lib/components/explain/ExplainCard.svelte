<script lang="ts">
	// ✨ Claude's take, under the report: the answer's Markdown drawn as text (never as markup), or the line that
	// stands in for it (no report yet, no key, Claude reading, why it failed). Nothing before the first press.
	import type { MdPart } from '@agoldenhub/page';
	import { Card } from '@agoldenhub/svelte-components';
	import { explain } from './explain.svelte.js';
	import { texts } from './texts.js';

	const line = $derived.by(() => {
		const s = explain.status;
		if (s.kind === 'waitScan') return texts.waitScan;
		if (s.kind === 'needKey') return texts.needKey;
		if (s.kind === 'reading') return texts.reading;
		if (s.kind === 'failed') return texts.failed(s.why);
		return '';
	});
</script>

{#snippet inline(parts: readonly MdPart[])}
	<!-- prettier-ignore -->
	{#each parts as part, index (index)}{#if part.bold}<b>{part.text}</b>{:else}{part.text}{/if}{/each}
{/snippet}

{#if explain.status.kind === 'answer'}
	<Card heading={texts.heading}>
		{#each explain.status.blocks as block, index (index)}
			{#if block.kind === 'ul'}
				<ul>
					{#each block.items as item, at (at)}<li>{@render inline(item)}</li>{/each}
				</ul>
			{:else if block.kind === 'h4'}
				<h4>{@render inline(block.parts)}</h4>
			{:else}
				<p>{@render inline(block.parts)}</p>
			{/if}
		{/each}
	</Card>
{:else if line}
	<p class="msg" class:bad={explain.status.kind === 'failed'} role="status">{line}</p>
{/if}

<style>
	.msg {
		margin: 10px 2px;
	}
	.msg:not(.bad) {
		color: var(--muted);
	}
	ul {
		margin: 6px 0;
		padding-left: 20px;
	}
	h4 {
		margin: 10px 0 4px;
	}
	p {
		margin: 6px 0;
		line-height: 1.45;
	}
</style>
