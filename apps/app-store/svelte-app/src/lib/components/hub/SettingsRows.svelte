<script lang="ts">
	// The app rows at the top of the Settings card.
	import { Button, SettingRow, Switch } from '@agoldenhub/svelte-components';
	import { hub } from '#lib/state/index.js';
	import type { BooleanSetting } from '#lib/contract/index.js';
	import { changeSetting, setInstallDir } from './actions.js';
	import { isDesktop } from './model.js';
	import { clearUpdateLog, showUpdateLog } from './updating.js';

	const info = $derived(hub.status);
	const platform = $derived(info.platform);

	const UPDATE_LOG_HINT =
		'What each update and "Update all" did (kept on this device), to see why one didn\'t go through.';
	const NOTIFY_HINT: Record<'windows' | 'linux' | 'other', string> = {
		windows:
			'aGoldenHub checks GitHub for new versions by itself every few hours and shows a Windows notification. It checks only while aGoldenHub is running: open, in the tray (if a tray switch is on), or started hidden by Start with Windows. Off: it only checks when you press Check for updates.',
		linux:
			'aGoldenHub checks GitHub for new versions by itself every few hours and shows a notification. It checks only while aGoldenHub is running: open, in the tray (if a tray switch is on), or started hidden by Start when I sign in. Off: it only checks when you press Check for updates.',
		other:
			'aGoldenHub checks GitHub for new versions by itself a few times a day and shows a notification. Off: it only checks when you pull down.'
	};
</script>

{#snippet toggle(title: string, hint: string, setting: BooleanSetting)}
	<SettingRow line {title} {hint}>
		<Switch bind:checked={() => info[setting], (on) => changeSetting(setting, on)} />
	</SettingRow>
{/snippet}

{#if hub.hasList}
	{@render toggle(
		'Tell me about updates',
		platform === 'windows' || platform === 'linux' ? NOTIFY_HINT[platform] : NOTIFY_HINT.other,
		'notify'
	)}
	{#if isDesktop(platform) || platform === 'android'}
		<SettingRow line title="Update log" hint={UPDATE_LOG_HINT}>
			<span class="buttons">
				<Button variant="mini" onclick={showUpdateLog}>Show the update log</Button><Button
					variant="mini"
					disabled={!!hub.pressed.clearLog}
					onclick={clearUpdateLog}
				>
					Clear the log
				</Button>
			</span>
		</SettingRow>
	{/if}
	{#if platform === 'android'}
		{@render toggle(
			'Install without asking (root)',
			'Installs and updates go through with no Android prompt, including first installs. Needs root (APatch).',
			'root'
		)}
		{#if info.root}
			{@render toggle(
				'Update my apps automatically',
				'A few times a day, new versions are installed quietly in the background. You get one notification saying what was updated.',
				'auto'
			)}
		{/if}
	{/if}
	{#if platform === 'windows'}
		<SettingRow
			line
			title="Install new apps in"
			hint={`${
				(info.installDir || '') + (info.installCustom ? '' : ' (the default)')
			}. Each app gets its own folder there, and keeps what you save with it in its Files folder. Apps already installed stay where they are and are updated there. A new, empty folder right on a drive (like D:\\aGolden) is opened to this Windows account only; another folder you pick keeps its own permissions.`}
		>
			<span class="buttons">
				<Button variant="mini" onclick={() => setInstallDir('pick')}>
					Change…
				</Button>{#if info.installCustom}<Button
						variant="mini"
						onclick={() => setInstallDir('default')}
					>
						Use the default ({info.installDefault || ''})
					</Button>{/if}
			</span>
		</SettingRow>
		{@render toggle(
			'Add a Start-menu shortcut when installing an app',
			'On: each app you install also gets a Start-menu shortcut. Off: no shortcut is made; open your apps from here with Open. Uninstalling still removes a shortcut if there is one.',
			'shortcut'
		)}
		{@render toggle(
			'Sort my apps by how much I use them',
			'Notes which app is in front while aGoldenHub runs and which apps you open from here, on this PC only, to put the ones you use first. Off: nothing is noted (what was noted is forgotten); the tiles at the top still put running apps first, then the ones opened from here since aGoldenHub started.',
			'useTrack'
		)}
		{@render toggle(
			'Start with Windows',
			'Starts hidden in the tray so it can watch for updates.',
			'startup'
		)}
	{/if}
	{#if platform === 'linux'}
		{@render toggle(
			'Start when I sign in',
			'Starts hidden in the tray so it can watch for updates (an entry in ~/.config/autostart).',
			'startup'
		)}
		{@render toggle(
			'Add apps to the app menu',
			"Apps installed from here get an entry in your desktop's app menu (a small file in ~/.local/share/applications, with its icon). Off: open them from here or from their file in ~/Applications.",
			'menu'
		)}
	{/if}
{/if}

<style>
	.buttons {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
	}
</style>
