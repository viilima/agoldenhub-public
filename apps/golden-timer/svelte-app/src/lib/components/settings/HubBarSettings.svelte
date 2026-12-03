<script lang="ts">
	// Settings → aGoldenHub: the shared card (@agoldenhub/svelte-components) with this page's list of the other apps.
	import { HubCard, hubTexts } from '@agoldenhub/svelte-components';
	import { OTHER_APPS } from '#lib/components/hub/index.js';
	import { isFrench } from '#lib/texts.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<HubCard apps={OTHER_APPS} texts={hubTexts(isFrench)} {heading} />
