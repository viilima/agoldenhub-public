<script lang="ts">
	// aGoldenTimer's screen: the three pages of the earlier app, each made of feature folders (src/lib/components/<feature>/).
	import { onMount } from 'svelte';
	import { LanguageCard, Tabs } from '@agoldenhub/svelte-components';
	import {
		CoinHistory,
		CoinPanel,
		type CallWonOutcome,
		spaceKey
	} from '#lib/components/coin/index.js';
	import { RandomPanel, randomTimer } from '#lib/components/random/index.js';
	import { TimesUpOverlay } from '#lib/components/timesup/index.js';
	import { installHostApi } from '#lib/host.js';
	import { TABS, type TabName, tabs } from '#lib/state/index.js';
	import { tabLabels, tabsLabel } from '#lib/texts.js';

	const tabList = TABS.map((value) => ({ value, label: tabLabels[value] }));

	function select(tab: TabName): void {
		tabs.show(tab);
	}

	/** the coin or die came up as called: the random timer answers */
	function callWon(): CallWonOutcome {
		return randomTimer.answerCall();
	}

	/** something Enter already acts on (a button, a field, a link, the die) */
	function takesEnter(target: EventTarget | null): boolean {
		return (
			target instanceof Element &&
			target.closest(
				'button, a, input, select, textarea, [role="button"], [tabindex], [contenteditable]'
			) !== null
		);
	}

	/** the earlier app's shortcuts on the coin page: Space flips or rolls, Enter starts or stops the random timer */
	function key(event: KeyboardEvent): void {
		if (tabs.current !== 'flip' || event.defaultPrevented) return;
		if (spaceKey(event, callWon)) return;
		if (event.key !== 'Enter' || event.ctrlKey || event.metaKey || event.altKey) return;
		if (takesEnter(event.target)) return;
		event.preventDefault();
		if (!event.repeat) randomTimer.toggle();
	}

	onMount(installHostApi);
</script>

<svelte:window onkeydown={key} />

<main>
	<h1>aGoldenTimer</h1>
	<Tabs tabs={tabList} value={tabs.current} onselect={select} label={tabsLabel} />
	<section hidden={tabs.current !== 'flip'} aria-label={tabLabels.flip}>
		<CoinPanel oncallwon={callWon} autostart={randomTimer.auto} />
		<RandomPanel />
		<CoinHistory />
	</section>
	<section hidden={tabs.current !== 'timers'} aria-label={tabLabels.timers}></section>
	<!-- so far only the language (it follows the system's until one is picked) -->
	<section hidden={tabs.current !== 'set'} aria-label={tabLabels.set}><LanguageCard /></section>
</main>
<TimesUpOverlay />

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
	section:not([hidden]) {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
</style>
