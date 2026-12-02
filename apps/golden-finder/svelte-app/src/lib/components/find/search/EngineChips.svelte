<script lang="ts">
	// One chip per engine asked: its name, what it gave (or why not), Open (its own results window) and Retry.
	import { Button } from '@agoldenhub/svelte-components';
	import { hasHost } from '#lib/bridge.js';
	import { ENGINE_IDS, optionTexts } from '#lib/components/options/index.js';
	import { retry, showEngine } from './actions.js';
	import type { Run } from './run.svelte.js';
	import { texts } from './texts.js';

	let { run }: { run: Run } = $props();

	const asked = $derived(
		ENGINE_IDS.flatMap((id) => {
			const chip = run.chips[id];
			return chip ? [{ id, chip }] : [];
		})
	);
	const host = hasHost();
</script>

{#if asked.length}
	<ul aria-label={texts.engines}>
		{#each asked as { id, chip } (id)}
			<li class={chip.state}>
				<b>{optionTexts.engines[id].name}</b>
				{#if chip.note}<span>{texts.note(chip.note)}</span>{/if}
				{#if chip.state !== 'run' && host}
					<Button
						size="small"
						variant="ghost"
						title={texts.openTitle}
						aria-label={chip.state === 'ask'
							? texts.openToAnswerLabel(optionTexts.engines[id].name)
							: texts.openLabel(optionTexts.engines[id].name)}
						onclick={() => {
							showEngine(id);
						}}
					>
						{chip.state === 'ask' ? texts.openToAnswer : texts.open}
					</Button>
					{#if chip.state === 'ask' || chip.state === 'bad'}
						<Button
							size="small"
							variant="ghost"
							aria-label={texts.retryLabel(optionTexts.engines[id].name)}
							onclick={() => {
								retry(id);
							}}
						>
							{texts.retry}
						</Button>
					{/if}
				{/if}
			</li>
		{/each}
	</ul>
{/if}

<style>
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		list-style: none;
		margin: 12px 0 0;
		padding: 0;
	}
	li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		padding: 5px 10px;
		border: 1px solid var(--line);
		border-left-width: 4px;
		border-radius: 10px;
		background: var(--card2);
		font-size: 0.85rem;
	}
	span {
		color: var(--muted);
	}
	.run {
		border-left-color: var(--muted);
	}
	.ok {
		border-left-color: var(--ok);
	}
	.bad {
		border-left-color: var(--bad);
	}
	.ask {
		border-left-color: var(--warn);
	}
</style>
