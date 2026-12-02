<script lang="ts">
	// Settings → Window (the desktop app only): minimize / close to the system tray, ask before quitting, the app's folder.
	import { TrayRows } from '@agoldenhub/page-parts';
	import { Card } from '@agoldenhub/svelte-components';
	import { texts } from './texts.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<Card heading={heading ? texts.windowCard : undefined}>
	<TrayRows />
</Card>
