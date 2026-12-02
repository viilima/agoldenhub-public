<script lang="ts">
	// Android: notifications are off for the app, so alarms can't ring while it is closed or the phone is locked.
	// Shown only while the host says so; its button opens the system setting (ffNotifCheck reads it again on return).
	import { Button } from '@agoldenhub/svelte-components';
	import { openNotifications } from './actions.js';
	import { host } from './host.svelte.js';
	import { texts } from './texts.js';
</script>

{#if host.offers('notifications') && host.notificationsOff}
	<div class="warning" role="alert">
		<p class="bad">{texts.notificationsOff}</p>
		<Button
			size="small"
			onclick={() => {
				void openNotifications();
			}}
		>
			{texts.turnOnNotifications}
		</Button>
	</div>
{/if}

<style>
	.warning {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
		padding: 10px 12px;
		border: 1px solid var(--bad);
		border-radius: 10px;
		background: var(--card2);
	}
	p {
		flex: 1 1 220px;
		margin: 0;
		overflow-wrap: anywhere;
	}
</style>
