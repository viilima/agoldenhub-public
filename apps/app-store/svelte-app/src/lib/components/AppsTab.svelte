<script lang="ts">
	import { hub } from '#lib/state/index.js';
	import { Button, Card, SegmentedControl } from '@agoldenhub/svelte-components';
	import { AppList, Launcher, VIEWS, type View } from '#lib/components/hub/index.js';
	import { updateAllFromBar } from '#lib/components/hub/updating.js';

	const count = $derived(hub.updatable.length);

	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') hub.search = '';
	}
</script>

<Launcher />
{#if count}
	<Card highlighted style="--card: #2c2410">
		<div class="allbar">
			<div class="grow">
				<b>⬆️ {count} update{count > 1 ? 's' : ''} ready</b><small>
					{hub.updatable.map((app) => app.name).join(', ')}
				</small>
			</div>
			<Button variant="gold" disabled={!!hub.pressed.all} onclick={updateAllFromBar}>
				Update all
			</Button>
		</div>
	</Card>
{/if}
{#if hub.error !== null}<p class="small bad">{hub.error}</p>{/if}
<div class="appbar">
	<input
		type="search"
		class="query"
		placeholder="Search apps"
		aria-label="Search apps"
		bind:value={hub.search}
		{onkeydown}
	/>
	<SegmentedControl
		label="How the apps are shown"
		options={hub.hasList ? VIEWS : []}
		value={hub.view}
		onselect={(view: View) => {
			hub.setView(view);
		}}
	/>
</div>
{#if hub.nothingAsked}
	<p class="small muted hint">
		{hub.status.platform === 'android'
			? 'Pull down to see what you can install.'
			: 'Press Check for updates to see what you can install.'}
	</p>
{/if}
<AppList />

<style>
	.allbar {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.grow {
		flex: 1;
		min-width: 0;
	}
	.grow small {
		display: block;
		color: var(--muted);
		font-size: 13.5px;
	}
	.grow b {
		display: block;
		font-size: 17px;
	}
	.hint {
		margin: 0 2px 10px;
	}
	/* the apps list's bar: a search box and four ways to show it */
	.appbar {
		display: flex;
		gap: 8px;
		align-items: center;
		flex-wrap: wrap;
		margin-bottom: 10px;
	}
	.query {
		flex: 1 1 200px;
		min-width: 0;
		background: var(--card);
		color: inherit;
		border: 1px solid var(--line);
		border-radius: 11px;
		padding: 9px 12px;
		font: inherit;
	}
	/* the border the light theme gave every text field */
	:global(html[data-agtheme='light']) .query {
		border-color: #c9ced6;
	}
	.query:focus {
		outline: none;
		border-color: var(--gold);
	}
</style>
