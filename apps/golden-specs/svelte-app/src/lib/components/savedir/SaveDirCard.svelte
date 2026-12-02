<script lang="ts">
	// Settings → Where files are saved: the folder, Change… (the host's picker), Use the default (only when a folder
	// was picked), and how the last change went. Only inside the app, once the host has said where files go: it asks
	// when it is first shown.
	import { Button, Card } from '@agoldenhub/svelte-components';
	import { isKeyOf } from '@agoldenhub/types';
	import { onMount } from 'svelte';
	import { hostInfo } from '#lib/state/index.js';
	import { changeFolder, loadFolder, useDefaultFolder } from './actions.js';
	import { saveDir } from './savedir.svelte.js';
	import { texts } from './texts.js';

	let { heading = true }: { heading?: boolean } = $props();

	onMount(() => {
		if (!saveDir.folder) void loadFolder();
	});

	const outcomeText = $derived.by(() => {
		const o = saveDir.outcome;
		if (!o) return '';
		if (o.kind === 'failed')
			return texts.failed(isKeyOf(texts.failCodes, o.why) ? texts.failCodes[o.why] : o.why);
		return (
			(o.kind === 'picked' ? texts.picked : texts.reset) +
			texts.moved(o.moved) +
			texts.notMoved(o.failed)
		);
	});
</script>

{#if saveDir.folder}
	<Card heading={heading ? texts.heading : undefined}>
		<p class="dir">{saveDir.folder.dir}</p>
		<p class="muted small">{hostInfo.platform === 'android' ? texts.hintAndroid : texts.hint}</p>
		<div class="acts">
			<Button
				variant="ghost"
				size="small"
				disabled={saveDir.busy}
				onclick={() => void changeFolder()}
			>
				{texts.change}
			</Button>
			{#if saveDir.folder.custom}
				<Button
					variant="ghost"
					size="small"
					disabled={saveDir.busy}
					onclick={() => void useDefaultFolder()}
				>
					{texts.useDefault}
				</Button>
			{/if}
		</div>
		<p class="msg small" class:bad={saveDir.outcome?.kind === 'failed'} role="status">
			{outcomeText}
		</p>
	</Card>
{/if}

<style>
	.dir {
		margin: 0 0 4px;
		word-break: break-all;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 8px;
	}
	.msg {
		margin: 8px 0 0;
		min-height: 1em;
	}
</style>
