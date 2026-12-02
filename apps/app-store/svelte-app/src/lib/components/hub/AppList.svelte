<script lang="ts">
	import { hub } from '#lib/state/index.js';
	import AppCard from './AppCard.svelte';

	const tileOpen = $derived(hub.view === 'tiles' && !!hub.openTile);

	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && tileOpen) hub.closeTile();
	}
</script>

<svelte:document {onkeydown} />

<div id="apps" class={[hub.hasList && `v-${hub.view}`]}>
	{#if !hub.hasList}
		<p class="muted">Loading…</p>
	{:else}
		{#if !hub.listedApps.length && hub.apps.length}
			<p class="muted none">No app matches “{hub.query}”.</p>
		{/if}
		{#each hub.listedApps as app (app.key)}
			<AppCard {app} />
		{/each}
	{/if}
</div>
<!-- Tiles: the dimmed page behind an opened tile; a click on it closes the tile -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
	id="tileBack"
	hidden={!tileOpen}
	onclick={() => {
		hub.closeTile();
	}}
></div>

<style>
	.none {
		padding: 18px;
		text-align: center;
	}
	#apps.v-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
		gap: 10px;
		margin-bottom: 10px;
	}
	#apps.v-tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
		gap: 8px;
		margin-bottom: 10px;
	}
	#tileBack {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.55);
		z-index: 59;
	}
	#tileBack[hidden] {
		display: none;
	}
</style>
