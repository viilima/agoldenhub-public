<!-- Settings → Updates, the last thing in Settings: the "Install right away" switch, "Check for updates" and
     "Force update" -->
<script lang="ts">
	import { hub, isFrench, updates } from '#lib/state/index.js';
	import { checkFromButton } from '#lib/components/hub/index.js';
	import { Button, Card, PressToConfirm, SettingRow, Switch } from '@agoldenhub/svelte-components';
	import { updatesHeading } from './updatesHeading.js';
	import { onDestroy, tick } from 'svelte';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading: showHeading = true }: { heading?: boolean } = $props();

	const text = isFrench
		? {
				installNow: "Installer tout de suite quand j'appuie sur Rechercher les mises à jour",
				installNowWhy:
					"Activé : une nouvelle version trouvée par votre recherche s'installe aussitôt. Désactivé : l'app dit seulement ce qu'elle a trouvé et attend que vous appuyiez sur Mettre à jour.",
				installedVersion: 'Version installée : ',
				forceWhy:
					"Forcer réinstalle la toute dernière version, même si c'est déjà celle-ci (utile quand une mise à jour est restée bloquée).",
				check: 'Rechercher les mises à jour',
				force: 'Forcer la mise à jour',
				confirmForce: 'Toucher encore pour réinstaller',
				busy: 'Un instant…',
				answerAtTop: "La réponse s'affiche en haut de la fenêtre.",
				failed: "Ça n'a pas marché : "
			}
		: {
				installNow: 'Install right away when I press Check for updates',
				installNowWhy:
					'On: a new version found by a check you start yourself installs at once. Off: the app only says what it found and waits for you to press Update.',
				installedVersion: 'You have ',
				forceWhy:
					"Force update downloads the newest version and installs it again, even when it's the one you have (handy when an update got stuck).",
				check: 'Check for updates',
				force: 'Force update',
				confirmForce: 'Tap again to reinstall it',
				busy: 'One moment…',
				answerAtTop: 'The answer shows at the top of the window.',
				failed: "That didn't work: "
			};

	let message = $state('');
	let checking = $state(false);
	let forcing = $state(false);
	/** Force update was tapped once and waits a few seconds for the second tap */
	const confirm = new PressToConfirm(2, 4000);

	async function check() {
		checking = true;
		message = text.busy;
		await tick();
		void checkFromButton(); // the name bar's button says how it went
		message = text.answerAtTop;
		checking = false;
	}

	// nothing in this app can reinstall itself on request
	function forceUpdate(): string {
		return `${text.failed}this copy can't install updates.`;
	}

	function onforce() {
		if (!confirm.press()) return;
		forcing = true;
		message = text.busy;
		message = forceUpdate();
		forcing = false;
	}

	onDestroy(() => {
		confirm.disarm();
	});
</script>

<Card heading={showHeading ? updatesHeading : undefined}>
	<SettingRow title={text.installNow} hint={text.installNowWhy}>
		<Switch
			bind:checked={
				() => updates.installNow,
				(on) => {
					updates.setInstallNow(on);
				}
			}
		/>
	</SettingRow>
	<SettingRow
		title={hub.version && `${text.installedVersion}v${hub.version}`}
		hint={text.forceWhy}
	/>
	<div class="actions">
		<Button size="small" disabled={checking} onclick={check}>
			{text.check}
		</Button>
		<Button size="small" disabled={forcing} onclick={onforce}>
			{confirm.isArmed ? text.confirmForce : text.force}
		</Button>
	</div>
	<div class="message">{message}</div>
</Card>

<style>
	.actions {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
	}
	/* stretch the buttons; their element is outside this component's scope */
	.actions > :global(button) {
		flex: 1 1 180px;
	}
	.message {
		margin-top: 8px;
		font-size: 13px;
		opacity: 0.85;
		min-height: 1em;
	}
</style>
