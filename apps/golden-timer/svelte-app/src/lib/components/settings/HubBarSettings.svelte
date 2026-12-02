<script lang="ts">
	// Settings → aGoldenHub: the shared card (@agoldenhub/page-parts) for this page's hub bar.
	import { HubBarCard } from '@agoldenhub/page-parts';
	import { hubBar } from '#lib/state/index.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<HubBarCard bar={hubBar} {heading} />
