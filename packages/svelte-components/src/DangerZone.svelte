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
	<div class="danger">
		<button
			type="button"
			class="head"
			aria-expanded={card.isOpen}
			onclick={() => {
				card.toggle();
			}}
		>
			<span aria-hidden="true">⚠</span>
			<span class="title">{texts.heading}</span>
			<span class="state">{card.isOpen ? `${texts.hide} ▾` : `${texts.show} ▸`}</span>
		</button>
		<div class="body" hidden={!card.isOpen}>
			{#if card.opening}
				<p class="why">{texts.why}</p>
				<div class="list">
					{#each card.opening.buttons as button (button)}
						<div class="row">
							<div class="what">{button.why}</div>
							<button
								type="button"
								class={['action', button.isArmed && 'armed']}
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
				<div class="message">{card.opening.message}</div>
			{/if}
		</div>
	</div>
{/if}

<style>
	/* Its own look, not the app's Card or Button: the same red box in every aGolden app. */
	.danger {
		margin: 14px 0;
		border: 1px solid color-mix(in srgb, var(--bad) 60%, transparent);
		border-radius: 10px;
		background: color-mix(in srgb, var(--bad) 12%, transparent);
		font-size: 14px;
		line-height: 1.4;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		min-height: 46px;
		padding: 12px 16px;
		background: transparent;
		border: 0;
		color: var(--bad);
		font: inherit;
		font-weight: 700;
		letter-spacing: 0.02em;
		text-align: left;
		white-space: nowrap;
		cursor: pointer;
	}
	.head:hover {
		background: color-mix(in srgb, var(--bad) 10%, transparent);
	}
	.head:focus-visible {
		outline: 2px solid var(--bad);
		outline-offset: -3px;
	}
	/* a click always lands on the button itself */
	.head span {
		pointer-events: none;
	}
	.title {
		flex: 1 1 auto;
		font-size: 15px;
	}
	.state {
		font-weight: 500;
		font-size: 13px;
		opacity: 0.85;
	}
	.body {
		padding: 0 16px 14px;
	}
	.why {
		font-size: 13px;
		opacity: 0.85;
		margin: 0 0 10px;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
		padding: 8px 0;
		border-top: 1px solid color-mix(in srgb, var(--bad) 25%, transparent);
	}
	.what {
		flex: 1 1 220px;
		font-size: 13px;
		opacity: 0.85;
	}
	.action {
		min-width: 270px;
		padding: 8px 14px;
		background: #8b1a1a;
		color: #fff;
		border: 1px solid #b02a2a;
		border-radius: 6px;
		font: inherit;
		font-weight: 600;
		white-space: nowrap;
		cursor: pointer;
	}
	.action:hover {
		background: #a32020;
	}
	.action:disabled {
		opacity: 0.5;
		cursor: default;
	}
	/* after :hover, so an armed button stays bright under the pointer */
	.action.armed {
		background: #c62828;
	}
	.message {
		min-height: 1em;
		margin-top: 6px;
		font-size: 13px;
		color: var(--bad);
	}
	@media (max-width: 520px) {
		.action {
			min-width: 0;
			width: 100%;
		}
	}
</style>
