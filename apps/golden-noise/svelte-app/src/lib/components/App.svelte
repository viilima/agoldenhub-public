<script lang="ts">
	// aGoldenNoise's screen: the update line, the Make and Settings tabs, the toast, the start setup.
	import { isFrench, textSize, updates } from '@agoldenhub/page';
	import {
		HubBar,
		hubTexts,
		PullToRefresh,
		SetupScreen,
		Tabs,
		TextSizeToast,
		Toast
	} from '@agoldenhub/svelte-components';
	import { onMount, untrack } from 'svelte';
	import { call, hasHost } from '#lib/bridge.js';
	import { history, soundChanged as keepInHistory } from '#lib/components/history/index.js';
	import { OTHER_APPS } from '#lib/components/hub/index.js';
	import { soundChanged as playChange } from '#lib/components/listen/index.js';
	import { texts as setupTexts, walkthrough } from '#lib/components/setup/index.js';
	import { holdToSpeakers } from '#lib/components/sound/index.js';
	import { claudeKey } from '#lib/components/speakers/index.js';
	import { check, UpdateLine, updateTexts, VersionFooter } from '#lib/components/updates/index.js';
	import { installHostApi } from '#lib/host.js';
	import {
		heardParams,
		hostInfo,
		loadSaved,
		saveNow,
		type Tab,
		tabs,
		toast
	} from '#lib/state/index.js';
	import MakeTab from './MakeTab.svelte';
	import SettingsTab from './SettingsTab.svelte';
	import { texts } from './texts.js';

	/** a check the user didn't start waits a moment after the window opens */
	const OPEN_CHECK_DELAY_MS = 1500;

	loadSaved();
	// a held setting saved past its speaker's safe line (an older version, an edited speaker) comes back inside it
	holdToSpeakers();
	history.load();
	const stopHost = installHostApi();

	const tabList = [
		{ value: 'make', label: texts.make },
		{ value: 'set', label: texts.settings }
	] as const;

	// what is heard changed: the preview follows, and History keeps it once it stays
	$effect(() => {
		heardParams();
		untrack(() => {
			playChange();
			keepInHistory();
		});
	});

	onMount(() => {
		claudeKey();
		let openCheck: ReturnType<typeof setTimeout> | undefined;
		if (hasHost())
			void call('info')
				.then((answer) => {
					hostInfo.receive(answer);
					if (updates.checkOnOpen)
						openCheck = setTimeout(() => void check(false), OPEN_CHECK_DELAY_MS);
				})
				.catch(() => undefined);
		return () => {
			clearTimeout(openCheck);
			stopHost();
		};
	});
</script>

<svelte:window onpagehide={saveNow} />
<svelte:document
	onvisibilitychange={() => {
		if (document.hidden) saveNow();
	}}
/>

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
	<MakeTab />
	<SettingsTab />
	<VersionFooter />
</main>
<HubBar apps={OTHER_APPS} texts={hubTexts(isFrench)} />
<Toast message={toast.message} shown={toast.shown} />
<TextSizeToast visible={textSize.toastVisible} percent={textSize.percent} />
{#if hostInfo.platform === 'android'}
	<!-- only checks, like opening the app: "Install right away" is for the button. A touch on a slider or field never pulls -->
	<PullToRefresh
		onrefresh={() => check(false)}
		pullText={updateTexts.pull}
		releaseText={updateTexts.release}
		busyText={updateTexts.checking}
		threshold={130}
		ignore="input, textarea, select"
	/>
{/if}
{#if walkthrough.isOpen}
	<SetupScreen {walkthrough} texts={setupTexts} />
{/if}

<style>
	main {
		display: flex;
		flex-direction: column;
		gap: 12px;
		max-width: 900px;
		margin: 0 auto;
		padding: 14px 16px 40px;
	}
</style>
