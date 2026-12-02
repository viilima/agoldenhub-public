<!-- Settings → Updates: the shared card with the hub's version, its "Install right away" setting and its check (the
     name bar's button says how it went) -->
<script lang="ts">
	import { hub, updates } from '#lib/state/index.js';
	import { checkFromButton } from '#lib/components/hub/index.js';
	import { UpdatesCard } from '@agoldenhub/svelte-components';
	import { updatesWords } from './updatesHeading.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();

	// nothing in this app can reinstall itself on request
	function forceUpdate(): string {
		return `${updatesWords.failed}this copy can't install updates.`;
	}
</script>

<UpdatesCard
	texts={updatesWords}
	{heading}
	version={hub.version}
	installNow={updates.installNow}
	oninstallnow={(on: boolean) => {
		updates.setInstallNow(on);
	}}
	oncheck={() => {
		void checkFromButton();
	}}
	onforce={forceUpdate}
/>
