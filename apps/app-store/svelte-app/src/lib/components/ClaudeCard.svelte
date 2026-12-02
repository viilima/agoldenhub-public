<script lang="ts">
	import { ClaudeKeyField } from '#lib/claude/index.js';
	import { Card } from '@agoldenhub/svelte-components';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<Card heading={heading ? 'Claude' : undefined}>
	<ClaudeKeyField />
	<!-- inline margin: the start setup's own rule for paragraphs would beat a scoped one -->
	<p class="hint" style="margin: 8px 0 0">
		With a key, an app with an update shows ✨ What's new: what changed, in plain words.
	</p>
</Card>

<style>
	.hint {
		font-size: 13.5px;
		color: var(--muted);
	}
</style>
