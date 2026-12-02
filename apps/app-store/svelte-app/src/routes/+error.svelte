<!-- Shown instead of the page when it can't start or render at all (SvelteKit's own would be a bare "500" on white,
	 which in a tray app looks like a dead window). The error itself already went to the host's log: src/hooks.client.ts. -->
<script lang="ts">
	import { page } from '$app/state';
	import { Button, Card } from '@agoldenhub/svelte-components';
</script>

<main>
	<Card>
		<h1>aGoldenHub couldn't show this screen</h1>
		<p class="muted">{page.error?.message ?? 'Something went wrong.'} ({page.status})</p>
		{#if window.HUBW}
			<p class="small muted">
				What happened is in Settings → Show the update log once the app works again.
			</p>
		{/if}
		<Button
			variant="gold"
			onclick={() => {
				location.reload();
			}}
		>
			Reload
		</Button>
	</Card>
</main>

<style>
	main {
		padding: 40px 16px;
		max-width: 560px;
		margin: 0 auto;
	}
	h1 {
		font-size: 18px;
		margin: 0 0 6px;
	}
</style>
