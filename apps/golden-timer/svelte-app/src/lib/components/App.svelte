<script lang="ts">
	// aGoldenTimer's screen: the three pages of the earlier app, each made of feature folders (src/lib/components/<feature>/).
	import { onMount } from 'svelte';
	import { HubBar, hubTexts, SetupScreen, Tabs } from '@agoldenhub/svelte-components';
	import {
		CoinHistory,
		CoinPanel,
		type CallWonOutcome,
		spaceKey
	} from '#lib/components/coin/index.js';
	import { AlarmsCard, alarms } from '#lib/components/alarms/index.js';
	import { CategoriesPanel, LogPanel, startLog } from '#lib/components/log/index.js';
	import { NotificationsWarning, startNative } from '#lib/components/native/index.js';
	import { OTHER_APPS } from '#lib/components/hub/index.js';
	import { texts as setupTexts, walkthrough } from '#lib/components/setup/index.js';
	import { RandomPanel, randomTimer } from '#lib/components/random/index.js';
	import { SettingsPage } from '#lib/components/settings/index.js';
	import { NewTimerCard, RunningCard, timers } from '#lib/components/timers/index.js';
	import { TimesUpOverlay } from '#lib/components/timesup/index.js';
	import { timersBadge } from '#lib/components/badge.js';
	import { installHostApi } from '#lib/host.js';
	import { type LogEntry, TABS, type TabName, tabs, timerLog } from '#lib/state/index.js';
	import { isFrench, tabLabels, tabsLabel } from '#lib/texts.js';

	const tabList = $derived(
		TABS.map((value) => ({
			value,
			label: tabLabels[value],
			...(value === 'timers' ? timersBadge(timers.list, randomTimer.phase) : {})
		}))
	);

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

	/**
	 * Once, at start: every timer picks itself up again, then the log settles what a closed app left running that no
	 * timer goes on with (finished when its time ran out, else cancelled).
	 */
	function startTimers(): void {
		randomTimer.restore();
		// alarms first: they hear about alarms that rang or were missed while the app was closed
		alarms.restore();
		timers.restore();
		const random = randomTimer.logId;
		timerLog.settle(new Set(random ? [...timers.logIds, random] : timers.logIds));
	}

	/** when a running timer of the log is due (its "Est. done"); null while paused, or kept secret */
	function endsAt(id: string): number | null {
		if (id === randomTimer.logId)
			return randomTimer.phase === 'running' && !randomTimer.hide ? randomTimer.endAt : null;
		return timers.list.find((t) => t.id === id && t.state === 'running')?.endAt ?? null;
	}

	/** the log's "Run again": the same name, category and length, as a new custom timer */
	function runAgain(entry: LogEntry): void {
		timers.start({ label: entry.label, cat: entry.cat, dur: entry.dur });
	}

	onMount(() => {
		startTimers();
		// finished timers move to the archive at midnight: checked now, then every minute
		const stopLog = startLog();
		const stopHost = installHostApi();
		// the host hears what will ring (Android rings it while the app is closed) and what the bubble shows
		const stopNative = startNative();
		return () => {
			stopNative();
			stopLog();
			stopHost();
		};
	});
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
	<section hidden={tabs.current !== 'timers'} aria-label={tabLabels.timers} class="columns">
		<div class="column">
			<NewTimerCard />
			<RunningCard />
			<AlarmsCard>
				{#snippet warning()}
					<NotificationsWarning />
				{/snippet}
			</AlarmsCard>
		</div>
		<div class="column">
			<LogPanel {endsAt} onrunagain={runAgain} />
			<CategoriesPanel />
		</div>
	</section>
	<section hidden={tabs.current !== 'set'} aria-label={tabLabels.set}>
		<SettingsPage />
	</section>
</main>
<TimesUpOverlay />
<HubBar apps={OTHER_APPS} texts={hubTexts(isFrench)} />
{#if walkthrough.isOpen}
	<SetupScreen {walkthrough} texts={setupTexts} />
{/if}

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
	section:not([hidden]),
	.column {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	/* Timers & log: the timers beside the log on a wide window, one under the other on a narrow one */
	section.columns:not([hidden]) {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));
		align-items: start;
	}
</style>
