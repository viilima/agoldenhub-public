<script module lang="ts">
	export interface RollingItem {
		/** a short symbol (an emoji) */
		icon: string;
		title: string;
		line: string;
	}
</script>

<script lang="ts">
	// A slim bar fixed at the bottom of the window that shows one item at a time, fading to the next every few seconds,
	// with one action and a close button. A spacer of the same height keeps the page's end visible above it.
	import { whileVisible } from '@agoldenhub/page';
	import { onMount } from 'svelte';

	interface Props {
		items: readonly RollingItem[];
		/** the small label before the items ("More …") */
		label: string;
		/** the one action (the app opens its link the way its hosts allow) */
		actionText: string;
		onaction: () => void;
		closeText: string;
		onclose: () => void;
		/** how long each item stays, ms */
		every?: number;
	}

	let { items, label, actionText, onaction, closeText, onclose, every = 6000 }: Props = $props();

	let at = $state(0);
	let fading = $state(false);
	const item = $derived(items.length ? items[at % items.length] : undefined);

	onMount(() => {
		at = Math.floor(Math.random() * Math.max(1, items.length));
		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		let fade: ReturnType<typeof setTimeout> | undefined;
		// it rests while the page is hidden
		const stop = whileVisible(every, () => {
			fading = !reduced;
			fade = setTimeout(
				() => {
					at = (at + 1) % Math.max(1, items.length);
					fading = false;
				},
				reduced ? 0 : 350
			);
		});
		return () => {
			stop();
			clearTimeout(fade);
		};
	});
</script>

<div class="spacer" aria-hidden="true"></div>
<aside class="bar" aria-label={label}>
	<span class="label">{label}</span>
	{#if item}
		<span class={['item', { fading }]} aria-live="polite">
			<span class="icon" aria-hidden="true">{item.icon}</span>
			<b>{item.title}</b>
			<span class="line">{item.line}</span>
		</span>
	{/if}
	<button type="button" class="action" onclick={onaction}>{actionText}</button>
	<button type="button" class="close" aria-label={closeText} title={closeText} onclick={onclose}>
		✕
	</button>
</aside>

<style>
	.spacer {
		height: calc(44px + env(safe-area-inset-bottom));
	}
	.bar {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 50;
		display: flex;
		align-items: center;
		gap: 10px;
		height: calc(44px + env(safe-area-inset-bottom));
		padding: 0 10px env(safe-area-inset-bottom) 12px;
		background: var(--card);
		border-top: 1px solid var(--line);
		color: var(--text);
		font-size: 13px;
	}
	.label {
		flex: none;
		font-size: 11px;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.03em;
		color: var(--gold);
	}
	.item {
		flex: 1 1 auto;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 8px;
		transition: opacity 0.35s;
	}
	.item.fading {
		opacity: 0;
	}
	.icon {
		font-size: 18px;
	}
	b {
		white-space: nowrap;
	}
	.line {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--dim);
	}
	.action {
		flex: none;
		padding: 6px 10px;
		border: 1px solid var(--gold);
		border-radius: 6px;
		background: none;
		color: var(--gold);
		font: inherit;
		font-weight: 700;
		white-space: nowrap;
		cursor: pointer;
	}
	.close {
		flex: none;
		padding: 4px 6px;
		border: 0;
		background: none;
		color: var(--dim);
		font-size: 15px;
		cursor: pointer;
	}
	@media (max-width: 520px) {
		.label,
		.line {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.item {
			transition: none;
		}
	}
</style>
