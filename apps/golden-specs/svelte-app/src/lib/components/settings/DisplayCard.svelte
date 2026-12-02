<script lang="ts">
	// Settings → Display: the shared Text size and Theme rows, and the desktop app's window / tray switches
	// (@agoldenhub/page-parts), in this app's card.
	import { DisplayRows, TrayRows } from '@agoldenhub/page-parts';
	import { Card } from '@agoldenhub/svelte-components';
	import { texts } from '#lib/texts.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<Card heading={heading ? texts.display : undefined}>
	<DisplayRows />
	{#if window.trayOpt}<TrayRows />{/if}
</Card>
