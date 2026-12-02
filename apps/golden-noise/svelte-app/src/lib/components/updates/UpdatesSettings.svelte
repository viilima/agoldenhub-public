<script lang="ts">
	// Settings → Updates: the shared card, with "Check for updates when the app opens" first.
	import { updates } from '@agoldenhub/page';
	import { SettingRow, Switch, UpdatesCard, updatesTexts } from '@agoldenhub/svelte-components';
	import { hostInfo, isFrench } from '#lib/state/index.js';
	import { check, force } from './actions.js';
	import { texts } from './texts.js';

	let { heading = true }: { heading?: boolean } = $props();
	const words = updatesTexts(isFrench);
</script>

<UpdatesCard
	texts={words}
	{heading}
	version={hostInfo.version}
	installNow={updates.installNow}
	oninstallnow={(on: boolean) => {
		updates.setInstallNow(on);
	}}
	oncheck={() => {
		void check();
	}}
	onforce={force}
>
	<SettingRow title={texts.checkOnOpen} hint={texts.checkOnOpenWhy}>
		<Switch
			label={texts.checkOnOpen}
			checked={updates.checkOnOpen}
			onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
				updates.setCheckOnOpen(event.currentTarget.checked);
			}}
		/>
	</SettingRow>
</UpdatesCard>
