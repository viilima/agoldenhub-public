<script lang="ts">
	// Minimal: the whole machine in a few lines to paste in a chat, with Copy.
	import { Button } from '@agoldenhub/svelte-components';
	import { Timer } from '@agoldenhub/types';
	import { copyLines } from './actions.js';
	import Icon from './Icon.svelte';
	import { texts } from './texts.js';

	/** how long "Copied" shows */
	const SAID_MS = 1800;

	let { lines }: { lines: readonly string[] } = $props();
	let said = $state('');
	const back = new Timer();

	$effect(() => () => {
		back.stop();
	});

	async function copy(): Promise<void> {
		said = (await copyLines(lines)) ? texts.copied : texts.notCopied;
		back.start(() => {
			said = '';
		}, SAID_MS);
	}
</script>

<section class="spec">
	<h2>
		<Icon name="system" /><span>{texts.levels[0]}</span>
		<Button size="small" class="copy" onclick={() => void copy()}>{said || texts.copy}</Button>
	</h2>
	<pre>{lines.join('\n')}</pre>
</section>

<style>
	.spec {
		grid-column: 1 / -1;
		background: var(--card);
		border: 1px solid var(--line);
		border-radius: 16px;
		padding: 14px 16px;
	}
	h2 {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		font-size: 0.8rem;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--gold);
	}
	h2 :global(.copy) {
		margin-left: auto;
		text-transform: none;
		letter-spacing: normal;
	}
	pre {
		margin: 4px 0 0;
		white-space: pre-wrap;
		font:
			14px/1.7 ui-monospace,
			Consolas,
			monospace;
		user-select: text;
	}
</style>
