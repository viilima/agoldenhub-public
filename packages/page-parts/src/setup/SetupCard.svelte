<!-- Settings → Start setup, after the Display card; it also opens the start setup by itself the first time -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { Button, Card } from '@agoldenhub/svelte-components';
	import { firstRun } from './firstRun.svelte.js';
	import { texts } from './texts.js';
	import type { Walkthrough } from './walkthrough.svelte.js';

	/** `canOpen`: the first time, the setup opens once this says every screen can show (firstRun) */
	let { walkthrough, canOpen }: { walkthrough: Walkthrough; canOpen?: () => boolean } = $props();

	// once, as the card is set up: the walkthrough and canOpen it was given
	untrack(() => {
		firstRun(walkthrough, canOpen);
	});
</script>

<!-- put away while the setup is up: it is not one of its screens -->
<Card heading={texts.title} hidden={walkthrough.isOpen}>
	<div class="why">{texts.runAgainWhy}</div>
	<Button size="small" onclick={() => walkthrough.start()}>
		{texts.runAgain}
	</Button>
</Card>

<style>
	.why {
		font-size: 13px;
		opacity: 0.75;
		margin: 0 0 8px;
	}
</style>
