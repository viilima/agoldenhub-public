<script lang="ts">
	// Settings → Updates: the shared card with this app's name, version and updater.
	import { UpdatesSettings } from '@agoldenhub/page-parts';
	import { hostInfo } from '#lib/state/index.js';
	import { APP_NAME, updater } from './updater.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<UpdatesSettings {updater} appName={APP_NAME} version={hostInfo.version} {heading} />
