<script lang="ts">
	import { onMount } from 'svelte';
	import { installHostApi } from '#lib/host.js';
	import { hub, tabs } from '#lib/state/index.js';
	import {
		PullToCheck,
		UpdateLog,
		inView,
		pollRunning,
		prepareHub,
		runHub
	} from '#lib/components/hub/index.js';
	import { walkthrough } from '#lib/components/setup/index.js';
	import { report } from '#lib/report.js';
	import { veil } from '@agoldenhub/page-parts';
	import { errorMessage } from '@agoldenhub/types';
	import { SetupScreen } from '@agoldenhub/page-parts';
	import { Button } from '@agoldenhub/svelte-components';
	import AppsTab from './AppsTab.svelte';
	import CheckProgress from './CheckProgress.svelte';
	import Dialog from './Dialog.svelte';
	import NameBar from './NameBar.svelte';
	import SettingsTab from './SettingsTab.svelte';
	import Tabs from './Tabs.svelte';
	import Toast from './Toast.svelte';

	installHostApi();
	prepareHub();

	onMount(runHub);
</script>

<svelte:window onfocus={() => pollRunning()} />
<svelte:document onvisibilitychange={() => inView() && pollRunning()} />

<!-- what a tab shows instead when something in it throws while rendering: the rest of the window keeps working
	 (the error goes to the host's log: src/lib/report.ts) -->
{#snippet failed(error: unknown, reset: () => void)}
	<p class="small bad">This part stopped working: {errorMessage(error)}</p>
	<Button size="small" onclick={reset}>Try again</Button>
{/snippet}

<NameBar />
<main>
	<Tabs />
	<div hidden={tabs.current !== 'apps'}>
		<svelte:boundary
			{failed}
			onerror={(error) => {
				report('Apps tab', error);
			}}
		>
			<AppsTab />
		</svelte:boundary>
		<p class="checked">{hub.checkedText}</p>
	</div>
	<!-- SettingsTab hides itself; the wrapper keeps its fallback off the Apps tab too -->
	<div hidden={tabs.current !== 'set'}>
		<svelte:boundary
			{failed}
			onerror={(error) => {
				report('Settings tab', error);
			}}
		>
			<SettingsTab />
		</svelte:boundary>
	</div>
</main>
<Toast />
<Dialog />
<CheckProgress />
<UpdateLog />
<PullToCheck />
{#if walkthrough.isOpen}
	<!-- a broken start setup must not leave the window hidden behind it: it closes, and the app shows -->
	<svelte:boundary
		onerror={(error) => {
			report('start setup', error);
			walkthrough.close();
			veil(false);
		}}
	>
		<SetupScreen {walkthrough} />
	</svelte:boundary>
{/if}

<style>
	main {
		padding: 14px 16px 40px;
		max-width: 900px;
		margin: 0 auto;
	}
	.checked {
		font-size: 13.5px;
		color: var(--muted);
	}
</style>
