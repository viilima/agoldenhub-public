<script lang="ts">
	// Settings → Display: the shared card (Text size and Theme, @agoldenhub/svelte-components) in the page's language.
	import { DisplayCard, displayTexts } from '@agoldenhub/svelte-components';
	import { isFrench } from '#lib/texts.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<DisplayCard {heading} texts={displayTexts(isFrench)} />
