<script lang="ts">
	import { Button, Card, ProgressBar, Spinner, Switch } from '@agoldenhub/svelte-components';
	import { hub } from '#lib/state/index.js';
	import {
		closeApp,
		locate,
		openApp,
		openFolder,
		openGitHub,
		setAdmin,
		uninstall,
		explainWhatsNew
	} from './actions.js';
	import { adminApplies, appIconUrl, appStatus, isDesktop, versionLine } from './model.js';
	import { install } from './updating.js';
	import type { AppEntry } from '#lib/contract/index.js';
	import type { WhatsNew } from '#lib/state/hub.svelte.js';
	import type { MdPart } from '#lib/claude/api.js';

	let { app }: { app: AppEntry } = $props();

	const adminId = $props.id();
	const platform = $derived(hub.status.platform);
	const desktop = $derived(isDesktop(platform));
	const status = $derived(appStatus(app, platform));
	const tiles = $derived(hub.view === 'tiles');
	const list = $derived(hub.view === 'list');
	const open = $derived(tiles && hub.openTile === app.key);
	// a closed tile shows only its icon, name and status
	const full = $derived(!tiles || open);
	const busy = $derived(hub.installing[app.key]);
	const starting = $derived(hub.starting[app.key]);
	const progress = $derived(hub.progress[app.key]);
	const news = $derived(hub.whatsNew[app.key]);
	const adminOffered = $derived(adminApplies(app, platform));
	const adminGains = $derived(app.adminCan.length);
	const notHub = $derived(app.key !== 'hub');

	const tooltip = $derived(
		tiles
			? app.name +
					(open
						? ''
						: `: click to open it${
								adminOffered && adminGains
									? ' (its buttons and Run as administrator)'
									: ' (its buttons)'
							}`)
			: undefined
	);

	const held = (action: string) => hub.pressed[`${app.key}:${action}`];

	// Tiles: a click anywhere but on a control opens the tile. Inside the pop-up nothing closes it but ✕, Esc or outside.
	function openTile(event: MouseEvent) {
		if (!tiles || (event.target instanceof Element && event.target.closest('button,a,input,label')))
			return;
		if (!open) hub.showTile(app.key);
	}
</script>

{#snippet inline(parts: MdPart[])}{#each parts as part, at (at)}{#if part.bold}<b>
				{part.text}
			</b>{:else}{part.text}{/if}{/each}{/snippet}

{#snippet newsBox(news: WhatsNew)}
	<div class="whats-new">
		{#if news.kind === 'nokey'}
			Add your Claude API key under <b>Settings → Claude</b> to use this.
		{:else if news.kind === 'reading'}
			✨ Claude is reading what changed…
		{:else if news.kind === 'none'}
			No changes were listed between these versions.
		{:else if news.kind === 'answer'}
			<b>✨ New in {news.version}</b>
			{#each news.blocks as block, index (index)}
				{#if block.kind === 'ul'}
					<ul>
						{#each block.items as item, at (at)}<li>{@render inline(item)}</li>{/each}
					</ul>
				{:else if block.kind === 'h4'}
					<h4>{@render inline(block.parts)}</h4>
				{:else}
					<p>{@render inline(block.parts)}</p>
				{/if}
			{/each}
		{:else}
			<span class="bad">{news.message}</span>
		{/if}
	</div>
{/snippet}

<Card
	highlighted={status.kind === 'update'}
	class={[`in-${hub.view}`, { open }]}
	title={tooltip}
	onclick={openTile}
>
	{#if open}<button
			type="button"
			class="tile-close"
			title="Close (Esc)"
			onclick={() => {
				hub.closeTile();
			}}
		>
			✕
		</button>{/if}
	<div class="top">
		<div class="icon">
			{#if appIconUrl(app.key)}<img alt="" src={appIconUrl(app.key)} />{:else}{app.icon}{/if}
		</div>
		<b>{app.name}</b>
		{#if full && !list}<small>{app.desc}</small>{/if}
		<span class={['pill', status.pill]}>{status.label}</span>
		{#if app.admin && tiles}<span
				class="admin-badge"
				title="Opens as administrator (Windows asks each time)"
			>
				Admin
			</span>{/if}
	</div>
	{#if full}
		<!-- installing right now: the progress text stands in for the versions -->
		<p class="versions">
			{#if progress?.text}{progress.text}{:else}{#each versionLine(app, platform) as part, index (index)}{#if part.tag === 'b'}<b>
							{part.text}
						</b>{:else if part.tag === 'bad'}<span class="bad">
							{part.text}
						</span>{:else}{part.text}{/if}{/each}{/if}
		</p>
		<!-- Windows: "Run as administrator" (off at first); an app that gains nothing from it has no switch, only a line saying so -->
		{#if adminOffered && !adminGains}<p class="admin-none">Nothing gained from admin!</p>{/if}
		{#if adminOffered && adminGains}
			<div class="admin" title="Open it as administrator from aGoldenHub (Windows asks each time)">
				<label for={adminId}>Run as administrator</label>
				<Switch
					small
					id={adminId}
					bind:checked={() => hub.adminSwitch[app.key] ?? app.admin, (on) => setAdmin(app.key, on)}
				/>
			</div>
		{/if}
		{#if news && !news.atEnd}{@render newsBox(news)}{/if}
		{#if app.path && !list}<p class="small muted path">{app.path}</p>{/if}
		<div class="actions">
			{#if app.here}
				{#if app.installed && notHub && app.running && !app.service}
					<Button
						variant="stop"
						title="Close it the normal way"
						disabled={!!held('stop')}
						onclick={() => closeApp(app.key, 'stop')}
					>
						{held('stop')?.label || 'Stop'}
					</Button><Button
						title="End it right away, if it's stuck or won't close"
						disabled={!!held('forceClose')}
						onclick={() => closeApp(app.key, 'forceClose')}
					>
						{held('forceClose')?.label || 'Force close'}
					</Button>
				{:else if app.installed && notHub}
					<Button
						class={{ starting }}
						disabled={starting}
						aria-busy={starting ? 'true' : undefined}
						title={starting ? `Starting ${app.name}…` : undefined}
						onclick={() => openApp(app.key)}
					>
						{#if starting}<Spinner />Starting…{:else}Open{/if}
					</Button>
				{/if}
				{#if status.kind === 'update'}
					<Button variant="gold" disabled={busy} onclick={() => install(app.key)}>
						{busy ? 'Updating…' : 'Update'}
					</Button><Button
						title="What changed since your version, in plain words (Claude)"
						onclick={() => explainWhatsNew(app.key)}
					>
						✨ What's new
					</Button>
				{/if}
				{#if status.kind === 'notInstalled' && (app.latest || app.installUrl)}
					<Button variant="gold" disabled={busy} onclick={() => install(app.key)}>
						{busy ? 'Installing…' : 'Install'}
					</Button>
				{/if}
				{#if desktop && !app.fixedPlace}
					<Button onclick={() => locate(app.key)}>
						{app.installed ? 'Change location' : 'I already have it…'}
					</Button>
				{/if}
				{#if desktop && app.installed && app.path}
					<Button
						title={`Open the folder ${app.name} is installed in`}
						onclick={() => openFolder(app.key, 'folder')}
					>
						Open folder
					</Button><Button
						title={`Open the folder ${app.name} saves its files in`}
						onclick={() => openFolder(app.key, 'files')}
					>
						Files
					</Button>
				{/if}
				{#if app.installed && notHub}
					<Button
						variant="danger"
						disabled={busy || !!held('uninstall')}
						onclick={() => uninstall(app.key)}
					>
						Uninstall
					</Button>
				{/if}
			{/if}
			<Button onclick={() => openGitHub(app.key)}>GitHub</Button>
		</div>
	{/if}
	{#if progress}<div class="bar">
			<ProgressBar width={`${Math.max(3, progress.pct || 0)}%`} />
		</div>{/if}
	{#if full && news?.atEnd}{@render newsBox(news)}{/if}
</Card>

<style>
	/* the name and its status share the first line; the description gets the full width under them, so nothing is squeezed
     into a narrow column */
	.top {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		column-gap: 12px;
		row-gap: 2px;
	}
	.top > .icon {
		grid-column: 1;
		grid-row: 1/3;
		align-self: start;
	}
	.top > b {
		display: block;
		font-size: 17px;
		grid-column: 2;
		grid-row: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.top > small {
		color: var(--muted);
		font-size: 13.5px;
		grid-column: 2/4;
		grid-row: 2;
		line-height: 1.4;
	}
	.top > .pill {
		grid-column: 3;
		grid-row: 1;
	}
	.icon {
		width: 44px;
		height: 44px;
		border-radius: 12px;
		background: var(--card2);
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 24px;
		flex: none;
	}
	.icon img {
		width: 100%;
		height: 100%;
		border-radius: inherit;
		display: block;
	}
	.pill {
		font-size: 12.5px;
		font-weight: 600;
		padding: 4px 10px;
		border-radius: 20px;
		background: var(--card2);
		color: var(--muted);
		white-space: nowrap;
		flex: none;
	}
	.pill.ok {
		color: var(--ok);
		background: #12301c;
	}
	.pill.update {
		color: var(--ink);
		background: var(--gold);
	}
	.versions {
		font-size: 14px;
		color: var(--muted);
		margin: 10px 0 0;
	}
	.versions b {
		color: var(--text);
	}
	.path {
		margin: 4px 0 0;
	}
	.whats-new {
		margin-top: 10px;
		font-size: 14px;
		border-top: 1px solid var(--line);
		padding-top: 8px;
	}
	.actions {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		margin-top: 12px;
	}
	/* :global: the buttons are ui/Button's own elements. Opening an app: its button shows it's starting */
	/* (its pulse is lib/styles/hub.css) */
	.actions > :global(button.starting) {
		border: 2px solid var(--gold);
		cursor: progress;
		opacity: 1;
	}
	.bar {
		margin-top: 10px;
	}

	/* "Run as administrator" */
	.admin label {
		cursor: pointer;
	}
	.admin {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 10px 0 0;
		font-size: 13.5px;
		color: var(--muted);
		width: max-content;
		max-width: 100%;
	}
	/* an app that gains nothing from running as administrator: no switch, this line */
	.admin-none {
		margin: 10px 0 0;
		font-size: 12px;
		color: var(--muted);
	}
	.tile-close {
		position: absolute;
		top: 10px;
		right: 10px;
		padding: 4px 10px;
		font: inherit;
		font-weight: 600;
		font-size: 14px;
		border: 1px solid var(--line);
		background: var(--card2);
		color: var(--text);
		border-radius: 11px;
		cursor: pointer;
		white-space: nowrap;
	}

	/* Grid */
	:global(.card.in-grid) {
		margin: 0;
		display: flex;
		flex-direction: column;
	}
	:global(.card.in-grid) .actions {
		margin-top: auto;
		padding-top: 12px;
	}
	:global(.card.in-grid) .actions > :global(button) {
		padding: 6px 10px;
		font-size: 13.5px;
	}
	:global(.card.in-grid) .top > b {
		grid-column: 2/4;
		white-space: normal;
	}
	:global(.card.in-grid) .top > .pill {
		grid-column: 2;
		grid-row: 3;
		justify-self: start;
		margin-top: 4px;
	}
	:global(.card.in-grid) .top > .icon {
		grid-row: 1/4;
	}
	:global(.card.in-grid) .top > small {
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	:global(.card.in-grid) .path {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* List */
	:global(.card.in-list) {
		display: grid;
		grid-template-columns: minmax(340px, 1fr) minmax(0, auto);
		align-items: center;
		column-gap: 12px;
		padding: 8px 12px;
		margin-bottom: 6px;
		border-radius: 12px;
	}
	:global(.card.in-list) > * {
		grid-column: 1;
	}
	:global(.card.in-list) .actions {
		grid-column: 2;
		grid-row: 1/3;
		margin: 0;
		justify-content: flex-end;
	}
	:global(.card.in-list) .whats-new,
	:global(.card.in-list) .bar {
		grid-column: 1/-1;
	}
	:global(.card.in-list) .icon {
		width: 32px;
		height: 32px;
		border-radius: 9px;
		font-size: 18px;
	}
	:global(.card.in-list) .top > .icon {
		grid-row: 1;
	}
	:global(.card.in-list) .top {
		grid-template-columns: auto minmax(0, max-content) auto;
		justify-content: start;
	}
	:global(.card.in-list) .top > b {
		font-size: 15.5px;
	}
	:global(.card.in-list) .versions {
		margin: 2px 0 0 44px;
		font-size: 13px;
	}
	:global(.card.in-list) .actions > :global(button) {
		padding: 5px 10px;
		font-size: 13px;
	}
	:global(.card.in-list) .admin,
	:global(.card.in-list) .admin-none {
		margin: 2px 0 0 44px;
		font-size: 12.5px;
	}
	:global(.card.in-list) .admin-none {
		font-size: 11.5px;
	}
	@media (max-width: 700px) {
		:global(.card.in-list) {
			grid-template-columns: minmax(0, 1fr);
		}
		:global(.card.in-list) .actions {
			grid-column: 1;
			grid-row: auto;
			margin-top: 8px;
			justify-content: flex-start;
		}
	}

	/* Tiles */
	:global(.card.in-tiles) {
		margin: 0;
		padding: 12px 8px;
		text-align: center;
		cursor: pointer;
	}
	:global(.card.in-tiles):hover {
		border-color: var(--gold);
	}
	:global(.card.in-tiles) .top {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
	}
	:global(.card.in-tiles) .top > .icon {
		align-self: center;
	}
	:global(.card.in-tiles) .icon {
		width: 56px;
		height: 56px;
		border-radius: 14px;
		font-size: 30px;
	}
	/* one line: a long name ends in … (its full name is the tile's tooltip) */
	:global(.card.in-tiles) .top > b {
		font-size: 14.5px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 100%;
		overflow-wrap: normal;
	}
	:global(.card.in-tiles) .admin-badge {
		font-size: 11px;
		color: var(--gold);
		border: 1px solid var(--gold);
		border-radius: 20px;
		padding: 1px 7px;
	}
	:global(.card.in-tiles) .pill {
		font-size: 11.5px;
		padding: 3px 8px;
	}
	/* clicking a tile opens it as a pop-up over the page (✕, Esc or a click outside closes it) */
	:global(.card.in-tiles.open) {
		position: fixed;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		z-index: 60;
		width: min(560px, 92vw);
		max-height: 88vh;
		overflow: auto;
		cursor: default;
		padding: 22px 20px 18px;
		box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
		border-color: var(--gold);
	}
	:global(.card.in-tiles.open) .admin,
	:global(.card.in-tiles.open) .admin-none {
		margin: 10px auto 0;
		text-align: center;
	}
	:global(.card.in-tiles.open) .actions {
		justify-content: center;
	}
	:global(.card.in-tiles.open) .top > b {
		white-space: normal;
	}
</style>
