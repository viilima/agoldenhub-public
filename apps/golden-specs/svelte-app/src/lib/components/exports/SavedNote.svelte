<script lang="ts">
	// Under the saving buttons: where the files went (or why not), then Open the picture / Open the text, Share the
	// picture (Android) and Open folder (desktop). In a plain browser the files are downloads: no buttons.
	import { Button } from '@agoldenhub/svelte-components';
	import { isKeyOf } from '@agoldenhub/types';
	import { hasHost } from '#lib/bridge.js';
	import { hostInfo } from '#lib/state/index.js';
	import { openPicture, openSaveFolder, openText, sharePicture } from './actions.js';
	import { exportsState } from './exports.svelte.js';
	import { texts } from './texts.js';

	const inApp = hasHost();
	const explain = (why: string): string => (isKeyOf(texts.errors, why) ? texts.errors[why] : why);

	const message = $derived.by(() => {
		const n = exportsState.note;
		if (!n) return '';
		if (n.kind === 'saving') return texts.saving;
		if (n.kind === 'failed') return texts.failed(explain(n.why));
		if (n.kind === 'notOpened') return texts.notOpened(explain(n.why));
		const where = n.where || (n.downloaded ? texts.downloads : texts.saveFolder);
		const names = n.names.join(texts.and);
		if (n.what === 'summary') return texts.savedSummary(names, where);
		return n.what === 'auto' ? texts.savedAuto(names, where) : texts.saved(names, where);
	});
	const tone = $derived(
		exportsState.note?.kind === 'saved'
			? 'good'
			: exportsState.note?.kind === 'failed' || exportsState.note?.kind === 'notOpened'
				? 'bad'
				: ''
	);
	const files = $derived(inApp && (exportsState.picture !== null || exportsState.text !== null));
</script>

<div class="saved">
	<p class="msg {tone}" role="status">{message}</p>
	{#if files}
		<div class="acts">
			{#if exportsState.picture}
				<Button size="small" onclick={() => void openPicture()}>{texts.openPicture}</Button>
			{/if}
			{#if exportsState.text}
				<Button size="small" onclick={() => void openText()}>{texts.openText}</Button>
			{/if}
			{#if hostInfo.canShare && exportsState.picture}
				<Button size="small" onclick={() => void sharePicture()}>{texts.share}</Button>
			{/if}
			{#if hostInfo.canShow}
				<Button size="small" onclick={() => void openSaveFolder()}>{texts.openFolder}</Button>
			{/if}
		</div>
	{/if}
</div>

<style>
	.saved {
		flex-basis: 100%;
	}
	.msg {
		margin: 4px 2px;
		color: var(--muted);
		overflow-wrap: anywhere;
	}
	.msg:empty {
		display: none;
	}
	.good {
		color: var(--ok);
	}
	.bad {
		color: var(--bad);
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 6px;
	}
</style>
