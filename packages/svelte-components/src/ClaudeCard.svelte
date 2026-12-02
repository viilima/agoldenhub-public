<!-- Settings → Claude: the key field, then what the app does with the key (the app's own words, as children) -->
<script lang="ts">
	import type { ClaudeKey } from '@agoldenhub/page';
	import type { Snippet } from 'svelte';
	import Card from './Card.svelte';
	import { claudeTexts, type ClaudeTexts } from './claude-texts.js';
	import ClaudeKeyField from './ClaudeKeyField.svelte';

	interface Props {
		claudeKey: ClaudeKey;
		/** false when the start setup shows its own title instead */
		heading?: boolean;
		/** its words (`claudeTexts(french)`): English by default */
		texts?: ClaudeTexts;
		children?: Snippet;
	}

	let { claudeKey, heading = true, texts = claudeTexts(false), children }: Props = $props();
</script>

<Card heading={heading ? texts.heading : undefined}>
	<ClaudeKeyField {claudeKey} {texts} />
	{@render children?.()}
</Card>
