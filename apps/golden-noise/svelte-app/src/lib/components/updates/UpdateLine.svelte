<script lang="ts">
	// The shared update line (name bar, Check for updates, what the last check said) with this app's name, icon and
	// updater.
	import { UpdateLine } from '@agoldenhub/page-parts';
	import ICON from '#lib/assets/name-bar.png';
	import { hostInfo } from '#lib/state/index.js';
	import { APP_NAME, updater } from './updater.js';
</script>

<UpdateLine
	{updater}
	appName={APP_NAME}
	icon={ICON}
	version={hostInfo.version}
	hasHost={hostInfo.platform !== 'web'}
	android={hostInfo.platform === 'android'}
/>
