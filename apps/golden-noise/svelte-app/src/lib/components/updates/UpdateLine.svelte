<script lang="ts">
	// The shared update line with this app's name, version and updater.
	import { UpdateLine } from '@agoldenhub/page-parts';
	import { hostInfo } from '#lib/state/index.js';
	import { APP_NAME, updater } from './updater.js';
</script>

<UpdateLine
	{updater}
	appName={APP_NAME}
	version={hostInfo.version}
	hasHost={hostInfo.platform !== 'web'}
/>
