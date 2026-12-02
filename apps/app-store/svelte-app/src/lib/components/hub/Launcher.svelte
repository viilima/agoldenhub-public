<script lang="ts">
	import { hub } from '#lib/state/index.js';
	import { openApp } from './actions.js';
	import { appIconUrl } from './model.js';
	import { Spinner } from '@agoldenhub/svelte-components';
	import type { AppEntry } from '#lib/contract/index.js';
</script>

{#snippet icon(app: AppEntry)}
	{#if appIconUrl(app.key)}<img alt="" src={appIconUrl(app.key)} />{:else}<span>
			{app.icon}
		</span>{/if}
{/snippet}

<!-- one tap opens any aGolden app installed on this device -->
<div id="launch">
	{#each hub.launcherApps as app (app.key)}
		{@const starting = hub.starting[app.key]}
		<button
			type="button"
			class={{ starting, run: !starting && app.running }}
			disabled={starting}
			aria-busy={starting ? 'true' : undefined}
			title={starting
				? `Starting ${app.name}…`
				: app.running
					? `${app.name} is running: bring it up`
					: `Open ${app.name}`}
			onclick={() => openApp(app.key)}
		>
			{@render icon(app)}{#if starting}<small>
					<Spinner />Starting…
				</small>{:else}{app.name}{/if}
		</button>
	{/each}
</div>

<style>
	#launch {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
		gap: 8px;
		margin-bottom: 12px;
	}
	#launch button {
		font: inherit;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		padding: 10px 4px;
		white-space: normal;
		min-width: 0;
		overflow-wrap: normal;
		overflow: hidden;
		font-size: 11.5px;
		font-weight: 500;
		line-height: 1.2;
		text-align: center;
		text-decoration: none;
		border: 1px solid var(--line);
		border-radius: 14px;
		background: var(--card);
		color: var(--text);
		cursor: pointer;
	}
	#launch button:disabled {
		opacity: 0.5;
	}
	#launch button span {
		font-size: 26px;
	}
	/* running right now */
	#launch button.run {
		border: 2px solid var(--gold);
		box-shadow:
			0 0 0 1px color-mix(in srgb, var(--gold) 25%, transparent),
			0 0 14px color-mix(in srgb, var(--gold) 18%, transparent);
		padding: 9px 3px;
	}
	/* opening an app: the tile shows it's starting until its window is up (its pulse is lib/styles/hub.css) */
	#launch button.starting {
		border: 2px solid var(--gold);
		cursor: progress;
		opacity: 1;
	}
	#launch button img {
		width: 34px;
		height: 34px;
		border-radius: 8px;
	}
</style>
