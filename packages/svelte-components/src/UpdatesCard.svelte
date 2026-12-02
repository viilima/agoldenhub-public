<script lang="ts">
	import { errorMessage } from '@agoldenhub/types';
	import { onDestroy, tick } from 'svelte';
	import Button from './Button.svelte';
	import Card from './Card.svelte';
	import { PressToConfirm } from './press-to-confirm.svelte.js';
	import SettingRow from './SettingRow.svelte';
	import Switch from './Switch.svelte';
	import type { Snippet } from 'svelte';
	import type { UpdatesTexts } from './updates-texts.js';

	interface Props {
		texts: UpdatesTexts;
		/** false when the start setup shows its own title instead */
		heading?: boolean;
		/** the installed version ('' until it is known: the row has no title) */
		version: string;
		/** "Install right away when I press Check for updates" */
		installNow: boolean;
		oninstallnow: (on: boolean) => void;
		/** starts a check; its answer shows elsewhere (texts.answerAtTop says where) */
		oncheck: () => void;
		/** Force update, on the second tap: what to say about it (now, or once it is done) */
		onforce: () => string | Promise<string>;
		/** the app's own update rows, first ("Check for updates when the app opens") */
		children?: Snippet;
	}

	let {
		texts: text,
		heading: showHeading = true,
		version,
		installNow,
		oninstallnow,
		oncheck,
		onforce: forceUpdate,
		children
	}: Props = $props();

	let message = $state('');
	let checking = $state(false);
	let forcing = $state(false);
	/** Force update was tapped once and waits a few seconds for the second tap */
	const confirm = new PressToConfirm(2, 4000);

	async function check() {
		checking = true;
		message = text.busy;
		await tick();
		oncheck();
		message = text.answerAtTop;
		checking = false;
	}

	function done(result: string) {
		message = result;
		forcing = false;
	}

	function onforce() {
		if (!confirm.press()) return;
		forcing = true;
		message = text.busy;
		const result = forceUpdate();
		if (typeof result === 'string') done(result);
		else
			result.then(done, (error: unknown) => {
				done(text.failed + errorMessage(error));
			});
	}

	onDestroy(() => {
		confirm.disarm();
	});
</script>

<!-- Settings → Updates, the last thing in Settings: the "Install right away" switch, "Check for updates" and
     "Force update" -->
<Card heading={showHeading ? text.heading : undefined}>
	{@render children?.()}
	<SettingRow title={text.installNow} hint={text.installNowWhy}>
		<Switch
			bind:checked={
				() => installNow,
				(on) => {
					oninstallnow(on);
				}
			}
		/>
	</SettingRow>
	<SettingRow title={version && `${text.installedVersion}v${version}`} hint={text.forceWhy} />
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
