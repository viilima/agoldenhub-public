<!-- Settings → Claude: the shared card with the hub's key, and what the key is for here -->
<script lang="ts">
	import { claudeKey } from '#lib/claude/index.js';
	import { ClaudeCard } from '@agoldenhub/svelte-components';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<ClaudeCard {claudeKey} {heading}>
	<!-- inline margin: the start setup's own rule for paragraphs would beat a scoped one -->
	<p class="hint" style="margin: 8px 0 0">
		With a key, an app with an update shows ✨ What's new: what changed, in plain words.
	</p>
</ClaudeCard>

<style>
	.hint {
		font-size: 13.5px;
		color: var(--muted);
	}
</style>
