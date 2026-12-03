<script lang="ts">
	// The shared version line at the bottom of the page, with this app's updater.
	import { VersionFooter } from '@agoldenhub/page-parts';
	import { hostInfo } from '#lib/state/index.js';
	import { updater } from './updater.js';
</script>

<VersionFooter
	{updater}
	version={hostInfo.version}
	hasHost={hostInfo.platform !== 'web'}
	android={hostInfo.platform === 'android'}
/>
