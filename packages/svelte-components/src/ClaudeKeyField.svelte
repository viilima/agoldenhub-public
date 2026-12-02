<script lang="ts">
	import type { ClaudeKey } from '@agoldenhub/page';
	import { untrack } from 'svelte';
	import { claudeTexts, type ClaudeTexts } from './claude-texts.js';

	interface Props {
		claudeKey: ClaudeKey;
		/** its words (`claudeTexts(french)`): English by default */
		texts?: ClaudeTexts;
	}

	let { claudeKey, texts = claudeTexts(false) }: Props = $props();

	// set once, when the key is there (at once, or when its store answers): the field keeps what was typed, while the
	// saved key is the trimmed text
	const storedKey = $derived(claudeKey.isLoaded ? untrack(() => claudeKey.value) : '');
</script>

<div class="intro">{texts.intro}</div>
<div class="row">
	<input
		type="password"
		placeholder={texts.placeholder}
		autocomplete="off"
		value={storedKey}
		onchange={(event) => {
			claudeKey.save(event.currentTarget.value);
		}}
	/>
</div>
<div class="message">{texts.status[claudeKey.status]}</div>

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
	input {
		flex: 1 1 200px;
		min-width: 0;
		padding: 10px 12px;
		border-radius: 10px;
		border: 1px solid var(--line, #2c3038);
		background: var(--card2, #252931);
		color: inherit;
		font: inherit;
	}
	/* the light theme's fields are white; the theme is marked on <html>, outside this component */
	:global(html[data-agtheme='light']) input {
		background-color: #fff;
		color: #1b1f25;
		border-color: #c9ced6;
	}
	.message {
		margin-top: 6px;
	}
</style>
