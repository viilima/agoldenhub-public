<script lang="ts">
	// Settings → Updates: the shared card (@agoldenhub/page-parts) for this page's updater.
	import { UpdatesSettings } from '@agoldenhub/page-parts';
	import { updater } from '#lib/state/index.js';

	let { heading = true }: { heading?: boolean } = $props();
</script>

<UpdatesSettings {updater} {heading} />
