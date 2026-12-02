<script lang="ts">
	// Settings → Updates: the shared card, with "Check for updates when the app opens" first.
	import { isFrench, updates } from '@agoldenhub/page';
	import { SettingRow, Switch, UpdatesCard, updatesTexts } from '@agoldenhub/svelte-components';
	import type { SelfUpdates } from './selfUpdates.svelte.js';

	/** `updater`: the page's SelfUpdates; `heading`: false when the start setup shows its own title instead */
	let { updater, heading = true }: { updater: SelfUpdates; heading?: boolean } = $props();
	const words = updatesTexts(isFrench);
	const texts = $derived(updater.texts);
</script>

<UpdatesCard
	texts={words}
	{heading}
	version={updater.host.version}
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
