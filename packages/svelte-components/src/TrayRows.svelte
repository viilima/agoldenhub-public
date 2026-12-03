<script module lang="ts">
	import type { TrayOpt } from '@agoldenhub/page';
	import { asString, isRecord, prop } from '@agoldenhub/types';

	// What the desktop app keeps in tray.json (desktop-kit shell/tray.ts), shared by every copy of these rows on the
	// page. `start` is there only when the app offers starting at sign-in.
	const tray = $state<{ min: boolean; close: boolean; ask: boolean; start: boolean | null }>({
		min: false,
		close: false,
		ask: false,
		start: null
	});
	type TrayKey = 'min' | 'close' | 'ask' | 'start';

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

	async function read(trayOpt: TrayOpt): Promise<void> {
		if (asked) return;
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
	import Button from './Button.svelte';
	import SettingRow from './SettingRow.svelte';
	import Switch from './Switch.svelte';
	import { trayTexts, type TrayTexts } from './tray-texts.js';

	interface Props {
		/** the desktop app's window.trayOpt; nothing shows without it (Android, a plain browser) */
		trayOpt: TrayOpt | undefined;
		texts?: TrayTexts;
		/** after a switch changed (the hub asks for its status again) */
		onchange?: () => void;
		/** a change the desktop app didn't take (the call failed) is undone, so the switch shows what it still does */
		undoRefused?: boolean;
	}

	let { trayOpt, texts = trayTexts(false), onchange, undoRefused = false }: Props = $props();

	onMount(() => {
		if (trayOpt) void read(trayOpt);
	});

	const rows = $derived(
		(
			[
				['min', texts.min, texts.minWhy],
				['close', texts.close, texts.closeWhy],
				['ask', texts.ask, texts.askWhy],
				['start', texts.start, texts.startWhy]
			] as const
		).filter(([key]) => key !== 'start' || tray.start !== null)
	);

	async function change(key: TrayKey, on: boolean): Promise<void> {
		// a row only shows once the app said whether it is on (start: null hides it)
		const was = tray[key] === true;
		tray[key] = on;
		try {
			takeTray(await trayOpt?.({ [key]: on }));
		} catch {
			if (undoRefused) tray[key] = was;
		}
		onchange?.();
	}
</script>

<!-- the rows only the desktop app has: its window and tray (desktop-kit shell/tray.ts keeps them) -->
{#if trayOpt}
	{#each rows as [key, title, hint] (key)}
		<SettingRow line {title} {hint}>
			<Switch bind:checked={() => tray[key] === true, (on) => change(key, on)} />
		</SettingRow>
	{/each}
	{#if appDir}
		<SettingRow line title={texts.folder} hint={appDir}>
			<Button variant="mini" onclick={() => trayOpt({ __x: 'appdir', v: 'open' })}>
				{texts.open}
			</Button>
		</SettingRow>
	{/if}
{/if}
