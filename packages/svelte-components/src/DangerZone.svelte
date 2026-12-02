<!--
  Settings → Danger zone: a dark red card just above Updates, folded until you open it, with "Reset the app" and
  "Uninstall". Each button is pressed 3 times, then the app itself asks once more in a pop-up (Windows / Linux /
  Android's own), and only a Yes there does it.
-->
<script lang="ts">
	import type { DangerBridge } from '@agoldenhub/page';
	import { onDestroy, untrack } from 'svelte';
	import { DangerCard } from './danger.svelte.js';
	import type { DangerTexts } from './danger-texts.js';

	/** `bridge`: `findDangerBridge(window)` from @agoldenhub/page (null in a plain browser: nothing is drawn) */
	let { bridge, texts }: { bridge: DangerBridge | null; texts: DangerTexts } = $props();

	// The hosts put their bridge there before the page's scripts run, so this is decided once, with the first props.
	// The card must stay the same element: the start setup and the other Settings cards count on it.
	const card = untrack(() => bridge && new DangerCard(bridge, texts));

	onDestroy(() => card?.dispose());
</script>

{#if card}
	<div class="agd-card">
		<button
			type="button"
			class="agd-head"
			aria-expanded={card.isOpen}
			onclick={() => {
				card.toggle();
			}}
		>
			<span aria-hidden="true">⚠</span>
			<span class="agd-t">{texts.heading}</span>
			<span class="agd-s">{card.isOpen ? `${texts.hide} ▾` : `${texts.show} ▸`}</span>
		</button>
		<div class="agd-body" hidden={!card.isOpen}>
			{#if card.opening}
				<p class="agd-why">{texts.why}</p>
				<div class="agd-list">
					{#each card.opening.buttons as button (button)}
						<div class="agd-row">
							<div class="agd-w">{button.why}</div>
							<button
								type="button"
								class={['agd-b', button.isArmed && 'agd-armed']}
								disabled={button.isRunning}
								onclick={() => {
									button.press();
								}}
							>
								{button.text}
							</button>
						</div>
					{/each}
				</div>
				<div class="agd-m">{card.opening.message}</div>
			{/if}
		</div>
	</div>
{/if}

<style>
	/* Not the app's own card or buttons: one look in every aGolden app. Every property the page-wide card and button
     rules set is set here too; the scoped class is enough to win over them. */
	.agd-card {
		display: block;
		box-sizing: border-box;
		width: auto;
		margin: 14px 0;
		padding: 0;
		border: 1px solid rgba(200, 40, 40, 0.6);
		border-radius: 10px;
		background: rgba(150, 20, 20, 0.14);
		font-size: 14px;
		line-height: 1.4;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	.agd-head {
		display: flex;
		align-items: center;
		gap: 10px;
		box-sizing: border-box;
		width: 100%;
		min-height: 46px;
		height: auto;
		margin: 0;
		padding: 12px 16px;
		background: transparent;
		border: 0;
		border-radius: 0;
		outline: none;
		color: #e05252;
		font:
			700 15px/1.3 system-ui,
			-apple-system,
			'Segoe UI',
			sans-serif;
		letter-spacing: 0.02em;
		text-align: left;
		text-decoration: none;
		white-space: nowrap;
		cursor: pointer;
		opacity: 1;
	}
	.agd-head:hover {
		background: rgba(200, 40, 40, 0.1);
	}
	.agd-head:focus-visible {
		outline: 2px solid #e05252;
		outline-offset: -3px;
	}
	/* a click always lands on the button itself */
	.agd-head span {
		pointer-events: none;
	}
	.agd-t {
		flex: 1 1 auto;
		font-size: 15px;
	}
	.agd-s {
		font-weight: 500;
		font-size: 13px;
		opacity: 0.85;
		white-space: nowrap;
	}
	.agd-body {
		margin: 0;
		padding: 0 16px 14px;
	}
	.agd-why {
		font-size: 13px;
		opacity: 0.85;
		margin: 0 0 10px;
	}
	.agd-row {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
		margin: 0;
		padding: 8px 0;
		border-top: 1px solid rgba(200, 40, 40, 0.25);
	}
	.agd-w {
		flex: 1 1 220px;
		font-size: 13px;
		opacity: 0.85;
	}
	.agd-b {
		display: inline-block;
		box-sizing: border-box;
		width: auto;
		min-width: 270px;
		min-height: 0;
		margin: 0;
		padding: 8px 14px;
		background: #8b1a1a;
		color: #fff;
		border: 1px solid #b02a2a;
		border-radius: 6px;
		font:
			600 14px/1.3 system-ui,
			-apple-system,
			'Segoe UI',
			sans-serif;
		text-decoration: none;
		white-space: nowrap;
		cursor: pointer;
	}
	.agd-b:hover {
		background: #a32020;
	}
	.agd-b:disabled {
		opacity: 0.5;
		cursor: default;
	}
	/* after :hover, so an armed button stays bright under the pointer */
	.agd-b.agd-armed {
		background: #c62828;
	}
	.agd-m {
		min-height: 1em;
		margin-top: 6px;
		font-size: 13px;
		color: #e05252;
	}
	@media (max-width: 520px) {
		.agd-b {
			min-width: 0;
			width: 100%;
		}
	}
</style>
