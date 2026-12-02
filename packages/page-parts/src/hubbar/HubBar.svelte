<script lang="ts">
	// The aGoldenHub bar at the bottom of an aGolden app (not of the hub itself): the other apps one after the other,
	// "Get aGoldenHub", and ✕ to hide it (Settings brings it back). Off until turned on in Settings.
	import type { HubBar } from './hubBar.svelte.js';
	import GetHub from './GetHub.svelte';
	import HubBarApp from './HubBarApp.svelte';
	import { hubBarTexts as texts } from './texts.js';

	let { bar }: { bar: HubBar } = $props();

	/** while it shows: the page leaves room for it at the bottom, and it rolls through the apps */
	function shows(): () => void {
		document.documentElement.classList.add('ag-hb-on');
		const stop = bar.start();
		return () => {
			stop();
			document.documentElement.classList.remove('ag-hb-on');
		};
	}
</script>

{#if bar.shown && bar.current}
	<div class="bar" role="complementary" aria-label={texts.more} {@attach shows}>
		<span class="more">{texts.more}</span>
		<HubBarApp app={bar.current} />
		<GetHub />
		<button
			type="button"
			class="x"
			title={texts.hide}
			aria-label={texts.hide}
			onclick={() => {
				bar.setShown(false);
			}}
		>
			✕
		</button>
	</div>
{/if}

<style>
	.bar {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 50;
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 44px;
		box-sizing: border-box;
		padding: 0 10px 0 12px;
		padding-bottom: env(safe-area-inset-bottom);
		background: var(--card);
		border-top: 1px solid var(--line);
		color: var(--text);
		font-size: 13px;
		line-height: 1.2;
	}
	.more {
		flex: none;
		font-size: 11px;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.03em;
		color: var(--gold);
		white-space: nowrap;
	}
	.x {
		flex: none;
		padding: 4px 6px;
		border: 0;
		background: transparent;
		color: var(--muted);
		font-size: 15px;
		cursor: pointer;
	}
	:global(html.ag-hb-on body) {
		padding-bottom: calc(44px + env(safe-area-inset-bottom));
	}
	@media (max-width: 520px) {
		.more,
		.bar :global(.line) {
			display: none;
		}
	}
</style>
