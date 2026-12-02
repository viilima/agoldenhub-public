<script lang="ts">
	import { TextInput } from '@agoldenhub/svelte-components';
	import { claudeKey } from './key.svelte.js';

	const INTRO =
		'To use Claude here, paste an API key from your own Claude Console account (console.anthropic.com). It stays on this device and is only sent to Anthropic; each answer costs a few cents on your account.';

	// set once: the field keeps what was typed, while the saved key is the trimmed text. Under the desktop app the
	// page never has the key: the field stays empty and says whether one is kept.
	const storedKey = claudeKey.value;
	const placeholder = $derived(
		claudeKey.has && !claudeKey.value
			? 'A key is saved (hidden): paste another to replace it'
			: 'Claude API key (sk-ant-…)'
	);

	async function onchange(event: Event & { currentTarget: HTMLInputElement }): Promise<void> {
		const field = event.currentTarget;
		await claudeKey.save(field.value);
		// the desktop app has it now: it doesn't stay in the page
		if (!claudeKey.value) field.value = '';
	}
</script>

<div class="intro">{INTRO}</div>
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
<div class="message">{claudeKey.message}</div>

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
