<script lang="ts">
	// Settings → Claude: the shared key card, with what ✨ Explain it does with the key.
	import { ClaudeCard, claudeTexts } from '@agoldenhub/svelte-components';
	import { isFrench } from '#lib/state/index.js';
	import { claudeKey } from './key.js';
	import { texts } from './texts.js';

	let { heading = true }: { heading?: boolean } = $props();
</script>

<ClaudeCard claudeKey={claudeKey()} {heading} texts={claudeTexts(isFrench)}>
	<p class="muted small">{texts.keyWhy}</p>
</ClaudeCard>
