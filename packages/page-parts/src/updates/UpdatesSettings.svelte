<script lang="ts">
	// Settings → Updates: the shared card, with "Check for updates when the app opens" first. Its answers go to the
	// update line (`updater`).
	import { isFrench, updates } from '@agoldenhub/page';
	import { SettingRow, Switch, UpdatesCard, updatesTexts } from '@agoldenhub/svelte-components';
	import { updateLineTexts } from './texts.js';
	import type { Updater } from './updater.svelte.js';

	let {
		updater,
		appName,
		version,
		heading = true
	}: {
		updater: Updater;
		/** the app's name, as in its own words */
		appName: string;
		/** the installed version ('' in a plain browser) */
		version: string;
		heading?: boolean;
	} = $props();
	const words = updatesTexts(isFrench);
	const texts = $derived(updateLineTexts(appName));
</script>

<UpdatesCard
	texts={words}
	{heading}
	{version}
	installNow={updates.installNow}
	oninstallnow={(on: boolean) => {
		updates.setInstallNow(on);
	}}
	oncheck={() => {
		void updater.check();
	}}
	onforce={() => updater.force()}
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
