<script lang="ts">
	// Settings → Where files are saved (desktop only): the folder, Change… (the desktop app asks for a folder, and
	// whether the files already saved move too), Use the default (when another folder is chosen), Open.
	import { onMount } from 'svelte';
	import { Button, SettingRow } from '@agoldenhub/svelte-components';
	import { changeLine, type FolderAnswer, folderAnswer } from './answer.js';
	import { filesFolderTexts as texts } from './texts.js';

	let folder = $state<FolderAnswer | null>(null);
	let line = $state('');

	async function ask(v: 'get' | 'pick' | 'reset' | 'open'): Promise<void> {
		const trayOpt = window.trayOpt;
		if (!trayOpt) return;
		try {
			const a = folderAnswer(await trayOpt({ __x: 'folder', v }));
			if (!a) return;
			folder = a;
			if (v === 'pick' || v === 'reset') line = changeLine(a, texts);
		} catch {
			// the desktop app didn't answer: the row shows what it showed
		}
	}

	onMount(() => {
		void ask('get');
	});
</script>

{#if folder}
	<SettingRow line title={texts.heading} hint={folder.dir}>
		<Button variant="mini" onclick={() => void ask('open')}>{texts.open}</Button>
	</SettingRow>
	<p class="hint">{texts.hint}</p>
	<div class="row">
		<Button size="small" onclick={() => void ask('pick')}>{texts.change}</Button>
		{#if folder.custom}
			<Button size="small" onclick={() => void ask('reset')}>{texts.reset}</Button>
		{/if}
	</div>
	{#if line}<p class="hint" role="status">{line}</p>{/if}
{/if}

<style>
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.hint {
		margin: 6px 0;
		font-size: 0.85rem;
		color: var(--muted);
	}
</style>
