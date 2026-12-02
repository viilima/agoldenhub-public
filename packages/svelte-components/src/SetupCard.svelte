<!-- Settings → Start setup; it also opens the start setup by itself the first time (firstRun) -->
<script lang="ts">
	import { untrack } from 'svelte';
	import Button from './Button.svelte';
	import Card from './Card.svelte';
	import { firstRun } from './first-run.svelte.js';
	import type { SetupTexts } from './setup-texts.js';
	import type { Walkthrough } from './walkthrough.svelte.js';

	let { walkthrough, texts }: { walkthrough: Walkthrough; texts: SetupTexts } = $props();

	// the walkthrough the card was made with (one per app, never swapped)
	firstRun(untrack(() => walkthrough));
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
