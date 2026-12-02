<script lang="ts">
	import { Button, Modal } from '@agoldenhub/svelte-components';
	import { overlays } from '#lib/state/index.js';
	import { clearOpenUpdateLog } from './updating.js';

	// opens at the newest lines
	function toBottom(lines: HTMLElement) {
		lines.scrollTop = lines.scrollHeight;
	}
</script>

{#if overlays.updateLog}
	<Modal
		wide
		title="Update log (newest at the bottom, the last 500 lines)"
		onclose={() => (overlays.updateLog = null)}
	>
		<pre {@attach toBottom}>{overlays.updateLog.text}</pre>
		{#snippet actions()}
			<Button variant="mini" onclick={clearOpenUpdateLog}>Clear the log</Button>
		{/snippet}
	</Modal>
{/if}

<style>
	pre {
		margin: 0;
		max-height: 60vh;
		overflow: auto;
		font-size: 12px;
		white-space: pre-wrap;
	}
</style>
