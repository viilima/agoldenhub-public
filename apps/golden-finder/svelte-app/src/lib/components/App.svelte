<script lang="ts">
	// aGoldenFinder's screen: the update line, the Find / History / Settings tabs, the toast, the hub bar, the start
	// setup.
	import { HubBarView, SetupScreen } from '@agoldenhub/page-parts';
	import { textSize, updates } from '@agoldenhub/page';
	import { Tabs, TextSizeToast, Toast } from '@agoldenhub/svelte-components';
	import { onMount } from 'svelte';
	import { call, hasHost } from '#lib/bridge.js';
	import { FindTab } from '#lib/components/find/index.js';
	import { history, HistoryTab } from '#lib/components/history/index.js';
	import { options } from '#lib/components/options/index.js';
	import { SettingsPage } from '#lib/components/settings/index.js';
	import { walkthrough } from '#lib/components/setup/index.js';
	import { UpdateLine, updater } from '#lib/components/updates/index.js';
	import { installHostApi } from '#lib/host.js';
	import { hostInfo, hubBar, TABS, type Tab, tabs, toast } from '#lib/state/index.js';
	import { texts } from './texts.js';

	/** a check the user didn't start waits a moment after the window opens */
	const OPEN_CHECK_DELAY_MS = 1500;

	options.load();
	history.load();

	const tabList = TABS.map((value) => ({ value, label: texts.tab[value] }));

	onMount(() => {
		const stopHost = installHostApi();
		let openCheck: ReturnType<typeof setTimeout> | undefined;
		if (hasHost())
			void call('info')
				.then((answer) => {
					hostInfo.receive(answer);
					if (updates.checkOnOpen)
						openCheck = setTimeout(() => void updater.check(false), OPEN_CHECK_DELAY_MS);
				})
				.catch(() => undefined);
		return () => {
			clearTimeout(openCheck);
			stopHost();
		};
	});
</script>

<main>
	<UpdateLine />
	<Tabs
		tabs={tabList}
		value={tabs.current}
		label={texts.tabs}
		onselect={(tab: Tab) => {
			tabs.show(tab);
		}}
	/>
	<section hidden={tabs.current !== 'find'} aria-label={texts.tab.find}>
		<FindTab />
	</section>
	<section hidden={tabs.current !== 'hist'} aria-label={texts.tab.hist}>
		<HistoryTab />
	</section>
	<section hidden={tabs.current !== 'set'} aria-label={texts.tab.set}>
		<SettingsPage />
	</section>
</main>
<HubBarView bar={hubBar} />
<Toast message={toast.message} shown={toast.shown} />
<TextSizeToast visible={textSize.toastVisible} percent={textSize.percent} />
{#if walkthrough.isOpen}
	<SetupScreen {walkthrough} />
{/if}

<style>
	main {
		display: flex;
		flex-direction: column;
		gap: 12px;
		max-width: 1100px;
		margin: 0 auto;
		padding: 14px 16px 40px;
	}
	section:not([hidden]) {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
</style>
