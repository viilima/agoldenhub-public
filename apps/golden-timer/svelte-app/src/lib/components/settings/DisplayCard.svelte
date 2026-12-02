<script lang="ts">
	// Settings → Display: the shared Text size and Theme rows (@agoldenhub/page-parts), in this app's card.
	import { Card } from '@agoldenhub/svelte-components';
	import { DisplayRows } from '@agoldenhub/page-parts';
	import { texts } from './texts.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<Card heading={heading ? texts.displayCard : undefined}>
	<DisplayRows />
</Card>
