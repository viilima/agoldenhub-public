<!-- Settings → Claude: the key field, then what the app does with the key (the app's own words, as children) -->
<script lang="ts">
	import type { ClaudeKey } from '@agoldenhub/page';
	import type { Snippet } from 'svelte';
	import Card from './Card.svelte';
	import ClaudeKeyField from './ClaudeKeyField.svelte';

	interface Props {
		claudeKey: ClaudeKey;
		/** false when the start setup shows its own title instead */
		heading?: boolean;
		children?: Snippet;
	}

	let { claudeKey, heading = true, children }: Props = $props();
</script>

<Card heading={heading ? 'Claude' : undefined}>
	<ClaudeKeyField {claudeKey} />
	{@render children?.()}
</Card>
