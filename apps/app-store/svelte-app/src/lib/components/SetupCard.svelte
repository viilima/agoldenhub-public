<!-- Settings → Start setup, after the Display card; it also opens the start setup by itself the first time -->
<script lang="ts">
	import { firstRun, texts, walkthrough } from '#lib/components/setup/index.js';
	import { Button, Card } from '@agoldenhub/svelte-components';

	firstRun();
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
