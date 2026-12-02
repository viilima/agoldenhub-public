<script lang="ts">
	// Settings → Updates: the shared card (@agoldenhub/page-parts) for this app's own updates.
	import { UpdatesSettings } from '@agoldenhub/page-parts';
	import { updater } from '#lib/state/index.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<UpdatesSettings {updater} {heading} />
