<script lang="ts">
	// What shows while something is done: a bar with Dismiss, or (Settings: flash) the whole screen flashing until
	// dismissed. Rendered once by the root component; mounting it starts time's up.
	import { onMount } from 'svelte';
	import { Button } from '@agoldenhub/svelte-components';
	import { startTimesUp } from './actions.js';
	import { texts } from './texts.js';
	import { timesUp } from './timesUp.svelte.js';

	const what = $derived(texts.done(timesUp.titles));

	onMount(startTimesUp);

	/** while it shows, the window's title says it too (the app may be behind other windows) */
	function pageTitle(): () => void {
		const before = document.title;
		document.title = texts.pageTitle;
		return () => {
			document.title = before;
		};
	}

	/** Esc dismisses; Space too while the screen flashes (it hides everything else) */
	function key(event: KeyboardEvent): void {
		if (!timesUp.ringing) return;
		if (event.key !== 'Escape' && !(timesUp.flash && event.key === ' ')) return;
		event.preventDefault();
		event.stopPropagation();
		timesUp.dismiss();
	}

	function dismiss(): void {
		timesUp.dismiss();
	}
</script>

<svelte:document onkeydowncapture={key} />

{#if timesUp.ringing}
	<div class="up" {@attach pageTitle}>
		{#if timesUp.flash}
			<div class="flash" role="alertdialog" aria-live="assertive" aria-label={texts.label}>
				<div class="big">{texts.big}</div>
				<div class="what">{what}</div>
				<button type="button" onclick={dismiss}>{texts.dismiss}</button>
				<div class="hint">{texts.hint}</div>
			</div>
		{:else}
			<div class="bar" role="alert" aria-label={texts.label}>
				<b>{texts.label}</b>
				<span class="what">{what}</span>
				<Button variant="gold" onclick={dismiss}>{texts.dismiss}</Button>
			</div>
		{/if}
	</div>
{/if}

<style>
	.up {
		display: contents;
	}
	.flash {
		position: fixed;
		inset: 0;
		z-index: 2147483000;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 22px;
		text-align: center;
		padding: 24px;
		user-select: none;
		background: var(--gold);
		color: var(--ink);
		animation: flash 0.9s steps(1, end) infinite;
	}
	.big {
		font-size: clamp(56px, 14vw, 170px);
		font-weight: 900;
		letter-spacing: 0.04em;
		line-height: 1;
	}
	.flash .what {
		font-size: clamp(20px, 4vw, 40px);
		font-weight: 700;
		max-width: 90vw;
		overflow-wrap: anywhere;
	}
	.flash button {
		font: inherit;
		font-size: clamp(20px, 3.4vw, 32px);
		font-weight: 800;
		padding: 18px 54px;
		border-radius: 18px;
		border: 3px solid currentColor;
		background: transparent;
		color: inherit;
		cursor: pointer;
	}
	.hint {
		font-size: 15px;
		opacity: 0.8;
	}
	@keyframes flash {
		50% {
			background: var(--bg);
			color: var(--gold);
		}
	}
	.bar {
		position: fixed;
		left: 50%;
		bottom: 16px;
		transform: translateX(-50%);
		z-index: 2147483000;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 14px;
		max-width: calc(100vw - 32px);
		padding: 10px 14px;
		border-radius: 14px;
		background: var(--card);
		border: 2px solid var(--gold);
		color: var(--text);
	}
	.bar b {
		color: var(--gold);
	}
	.bar .what {
		overflow-wrap: anywhere;
	}
	@media (prefers-reduced-motion: reduce) {
		.flash {
			animation: none;
		}
	}
</style>
