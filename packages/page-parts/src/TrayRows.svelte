<script module lang="ts">
	import { asString, isRecord, prop } from '@agoldenhub/types';

	// What the desktop app (attach in packages/desktop-kit/src/shell/tray.ts) keeps in tray.json, shared by every copy of these rows on the page.
	const tray = $state({ min: false, close: false, ask: false });
	type TrayKey = keyof typeof tray;

	/** takes in what the desktop app says its options are now (only the three switches count) */
	function takeTray(answer: unknown): void {
		if (!isRecord(answer)) return;
		if (typeof answer.min === 'boolean') tray.min = answer.min;
		if (typeof answer.close === 'boolean') tray.close = answer.close;
		if (typeof answer.ask === 'boolean') tray.ask = answer.ask;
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
	const KEYS: readonly TrayKey[] = ['min', 'close', 'ask'];

	async function change(key: TrayKey, on: boolean): Promise<void> {
		const was = tray[key];
		tray[key] = on;
		try {
			takeTray(await window.trayOpt?.({ [key]: on }));
		} catch {
			// the desktop app didn't take it: the switch shows what it still does
			tray[key] = was;
		}
		onchange?.();
	}
</script>

<!-- the rows only the desktop app has: its window and tray (attach, @agoldenhub/desktop-kit/shell, keeps them) -->
{#if available()}
	{#each KEYS as key (key)}
		<SettingRow line title={texts[key].title} hint={texts[key].hint}>
			<Switch bind:checked={() => tray[key], (on) => change(key, on)} />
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
