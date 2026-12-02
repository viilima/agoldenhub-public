<script lang="ts">
	// aGoldenSpecs's screen: the update line, the Specs and Settings tabs, the hub bar, the start setup.
	import { updates } from '@agoldenhub/page';
	import { HubBarView, SetupScreen, UpdateLine } from '@agoldenhub/page-parts';
	import { PullToRefresh, Tabs, Toast } from '@agoldenhub/svelte-components';
	import { onMount } from 'svelte';
	import { call, hasHost } from '#lib/bridge.js';
	import { claudeKey, ExplainButton, ExplainCard } from '#lib/components/explain/index.js';
	import {
		afterScan,
		ExportButtons,
		levelChanged,
		SavedNote
	} from '#lib/components/exports/index.js';
	import { report, ReportPanel, scan } from '#lib/components/report/index.js';
	import { SettingsPage } from '#lib/components/settings/index.js';
	import { walkthrough } from '#lib/components/setup/index.js';
	import type { Report } from '#lib/contract/index.js';
	import { installHostApi } from '#lib/host.js';
	import { hostInfo, hubBar, type Tab, tabs, toast, updater } from '#lib/state/index.js';
	import { texts } from '#lib/texts.js';

	/** a check the user didn't start waits a moment after the window opens */
	const OPEN_CHECK_DELAY_MS = 1500;

	report.load();

	const tabList = [
		{ value: 'main', label: texts.specs },
		{ value: 'set', label: texts.settings }
	] as const;

	onMount(() => {
		const stopHost = installHostApi();
		// the Claude key starts loading now (an old plain-text one moves to the host), so Settings shows it filled
		claudeKey();
		let openCheck: ReturnType<typeof setTimeout> | undefined;
		const info = hasHost()
			? call('info')
					.then((answer) => {
						hostInfo.receive(answer);
						if (updates.checkOnOpen)
							openCheck = setTimeout(() => void updater.check(false), OPEN_CHECK_DELAY_MS);
					})
					.catch(() => undefined)
			: Promise.resolve();
		// a new or changed device: auto-save (when it is on) saves a report by itself
		// the saved files name the version, so auto-save waits for the info answer too
		void Promise.all([scan(), info]).then(([read]) => {
			if (read) void afterScan(read);
		});
		return () => {
			clearTimeout(openCheck);
			stopHost();
		};
	});
</script>

<main>
	<UpdateLine {updater} />
	<Tabs
		tabs={tabList}
		value={tabs.current}
		label={texts.tabs}
		onselect={(tab: Tab) => {
			tabs.show(tab);
		}}
	/>
	<section hidden={tabs.current !== 'main'} aria-label={texts.specs}>
		<ReportPanel
			onlevel={levelChanged}
			onscanned={(read: Report) => {
				void afterScan(read);
			}}
		>
			{#snippet actions()}<ExportButtons /><ExplainButton />{/snippet}
			{#snippet below()}<SavedNote />{/snippet}
		</ReportPanel>
		<ExplainCard />
	</section>
	<section hidden={tabs.current !== 'set'} aria-label={texts.settings}>
		<SettingsPage />
	</section>
</main>
<HubBarView bar={hubBar} />
<Toast message={toast.message} shown={toast.shown} />
{#if hostInfo.platform === 'android'}
	<PullToRefresh onrefresh={() => updater.check()} />
{/if}
{#if walkthrough.isOpen}
	<SetupScreen {walkthrough} />
{/if}

<style>
	main {
		max-width: 1200px;
		margin: 0 auto;
		padding: 14px 16px 40px;
	}
	section:not([hidden]) {
		display: flex;
		flex-direction: column;
		gap: 10px;
		margin-top: 12px;
	}
</style>
