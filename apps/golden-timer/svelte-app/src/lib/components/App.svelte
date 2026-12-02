<script lang="ts">
	// aGoldenTimer's screen: the three pages of the earlier app, each made of feature folders (src/lib/components/<feature>/).
	import { onMount } from 'svelte';
	import { Tabs } from '@agoldenhub/svelte-components';
	import { installHostApi } from '#lib/host.js';
	import { TABS, type TabName, tabs } from '#lib/state/index.js';
	import { tabLabels, tabsLabel } from '#lib/texts.js';

	const tabList = TABS.map((value) => ({ value, label: tabLabels[value] }));

	function select(tab: TabName): void {
		tabs.show(tab);
	}

	onMount(installHostApi);
</script>

<main>
	<h1>aGoldenTimer</h1>
	<Tabs tabs={tabList} value={tabs.current} onselect={select} label={tabsLabel} />
	<section hidden={tabs.current !== 'flip'} aria-label={tabLabels.flip}></section>
	<section hidden={tabs.current !== 'timers'} aria-label={tabLabels.timers}></section>
	<section hidden={tabs.current !== 'set'} aria-label={tabLabels.set}></section>
</main>

<style>
	main {
		padding: 14px 16px 40px;
		max-width: 1100px;
		margin: 0 auto;
	}
	h1 {
		font-size: 20px;
		margin: 0 0 10px;
	}
</style>
