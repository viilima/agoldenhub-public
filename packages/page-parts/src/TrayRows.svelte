<script module lang="ts">
	import { asString, isRecord, prop } from '@agoldenhub/types';

	// What the desktop app keeps in tray.json (attachTray in packages/electron/src/tray.ts, or desktop-kit's
	// shell/tray.ts), shared by every copy of these rows on the page. `start` is there only when the app offers starting
	// at sign-in (desktop-kit's `startAtSignIn`).
	const tray = $state<{ min: boolean; close: boolean; ask: boolean; start: boolean | null }>({
		min: false,
		close: false,
		ask: false,
		start: null
	});
	type TrayKey = keyof typeof tray;

	/** takes in what the desktop app says its options are now (only the switches count) */
	function takeTray(answer: unknown): void {
		if (!isRecord(answer)) return;
		if (typeof answer.min === 'boolean') tray.min = answer.min;
		if (typeof answer.close === 'boolean') tray.close = answer.close;
		if (typeof answer.ask === 'boolean') tray.ask = answer.ask;
		if (typeof answer.start === 'boolean') tray.start = answer.start;
	}

	let appDir = $state('');
	let asked = false;

	/** only the desktop app has trayOpt (its preload) */
	const available = (): boolean => typeof window.trayOpt === 'function';

	async function read(): Promise<void> {
		const trayOpt = window.trayOpt;
		if (asked || !trayOpt) return;
		asked = true;
		try {
			takeTray(await trayOpt());
			const answer = await trayOpt({ __x: 'appdir', v: 'get' });
			appDir = asString(prop(answer, 'dir'));
		} catch {
			asked = false;
		}
	}
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { Button, SettingRow, Switch } from '@agoldenhub/svelte-components';
	import { isFrench } from '@agoldenhub/page';
	import { trayTexts } from './trayTexts.js';

	/** `onchange`: after a switch changed (the hub reads its status again) */
	let { onchange }: { onchange?: () => void } = $props();

	onMount(read);

	const texts = trayTexts(isFrench);
	// the sign-in row only when the app's answer has that switch
	const keys = $derived(
		(['min', 'close', 'ask', 'start'] as const).filter(
			(key) => key !== 'start' || tray.start !== null
		)
	);

	async function change(key: TrayKey, on: boolean): Promise<void> {
		const was = tray[key];
		tray[key] = on;
		try {
			takeTray(await window.trayOpt?.({ [key]: on }));
		} catch {
			// the desktop app didn't take it: the switch shows what it still does (never null here: the sign-in row
			// shows only once the app said whether it starts at sign-in)
			tray[key] = was === true;
		}
		onchange?.();
	}
</script>

<!-- the rows only the desktop app has: its window and tray (its main process keeps them in tray.json) -->
{#if available()}
	{#each keys as key (key)}
		<SettingRow line title={texts[key].title} hint={texts[key].hint}>
			<Switch bind:checked={() => tray[key] === true, (on) => change(key, on)} />
		</SettingRow>
	{/each}
	{#if appDir}
		<SettingRow line title={texts.folder} hint={appDir}>
			<Button variant="mini" onclick={() => window.trayOpt?.({ __x: 'appdir', v: 'open' })}>
				{texts.open}
			</Button>
		</SettingRow>
	{/if}
{/if}
