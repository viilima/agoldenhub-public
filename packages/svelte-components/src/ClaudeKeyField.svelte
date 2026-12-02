<script lang="ts">
	import type { ClaudeKey } from '@agoldenhub/page';
	import { untrack } from 'svelte';
	import { claudeTexts, type ClaudeTexts } from './claude-texts.js';
	import TextInput from './TextInput.svelte';

	interface Props {
		claudeKey: ClaudeKey;
		/** its words (`claudeTexts(french)`): English by default */
		texts?: ClaudeTexts;
	}

	let { claudeKey, texts = claudeTexts() }: Props = $props();

	// set once, when the key is there (at once, or when its store answers): the field keeps what was typed, while the
	// saved key is the trimmed text. With a sealed store (the desktop app keeps the key) the page never has it: the
	// field stays empty and says whether one is kept.
	const storedKey = $derived(claudeKey.isLoaded ? untrack(() => claudeKey.value) : '');
	const placeholder = $derived(
		claudeKey.has && !claudeKey.value ? texts.placeholderSealed : texts.placeholder
	);

	function onchange(event: Event & { currentTarget: HTMLInputElement }): void {
		const field = event.currentTarget;
		void claudeKey.save(field.value).then(() => {
			// a sealed store has it now: it doesn't stay in the page
			if (!claudeKey.value) field.value = '';
		});
	}
</script>

<div class="intro">{texts.intro}</div>
<div class="row">
	<TextInput
		type="password"
		class="key"
		{placeholder}
		autocomplete="off"
		value={storedKey}
		{onchange}
	/>
</div>
<div class="message">
	{claudeKey.status === 'error' ? claudeKey.error : texts.status[claudeKey.status]}
</div>

<style>
	.intro {
		font-size: 13.5px;
		color: var(--muted);
	}
	.row {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		margin-top: 8px;
	}
	.row > :global(.key) {
		flex: 1 1 200px;
	}
	.message {
		margin-top: 6px;
	}
</style>
