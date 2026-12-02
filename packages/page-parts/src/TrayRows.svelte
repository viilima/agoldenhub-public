<script module lang="ts">
	import { asString, isRecord, prop } from '@agoldenhub/types';

	// What the desktop app (attachTray in packages/electron/src/tray.ts) keeps in tray.json, shared by every copy of these rows on the page.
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

	/** `onchange`: after a switch changed (the hub reads its status again) */
	let { onchange }: { onchange?: () => void } = $props();

	onMount(read);

	const ROWS = [
		[
			'min',
			'Minimize to the system tray',
			'The minimize button hides the window next to the clock.'
		],
		[
			'close',
			'Close to the system tray',
			'The X hides the window instead of quitting; quit from the icon next to the clock.'
		],
		['ask', 'Ask before quitting', "The X (when it doesn't close to the tray) and Quit ask first."]
	] as const;

	async function change(key: TrayKey, on: boolean): Promise<void> {
		tray[key] = on;
		try {
			takeTray(await window.trayOpt?.({ [key]: on }));
		} catch {}
		onchange?.();
	}
</script>

<!-- the rows only the desktop app has: its window and tray (attachTray, @agoldenhub/electron, keeps them) -->
{#if available()}
	{#each ROWS as [key, title, hint] (key)}
		<SettingRow line {title} {hint}>
			<Switch bind:checked={() => tray[key], (on) => change(key, on)} />
		</SettingRow>
	{/each}
	{#if appDir}
		<SettingRow line title="This app's folder" hint={appDir}>
			<Button variant="mini" onclick={() => window.trayOpt?.({ __x: 'appdir', v: 'open' })}>
				Open
			</Button>
		</SettingRow>
	{/if}
{/if}
