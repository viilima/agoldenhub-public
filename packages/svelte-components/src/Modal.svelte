<script lang="ts">
	import type { Snippet } from 'svelte';
	import Button from './Button.svelte';

	/** the app's own pop-up (instead of the system's white message boxes): ✕, Esc or a click outside close it */
	interface Props {
		title: string;
		onclose: () => void;
		/** wide: up to 900px instead of 560px (the update log) */
		wide?: boolean;
		children: Snippet;
		actions?: Snippet;
	}

	let { title, onclose, wide = false, children, actions }: Props = $props();
	const titleId = $props.id();

	function onkeydowncapture(event: KeyboardEvent) {
		if (event.key !== 'Escape') return;
		event.preventDefault();
		event.stopPropagation();
		onclose();
	}

	// gives the focus back to whatever had it before the pop-up
	function restoreFocus() {
		const before = document.activeElement;
		return () => {
			if (before instanceof HTMLElement || before instanceof SVGElement) before.focus();
		};
	}
</script>

<svelte:document {onkeydowncapture} />

<div
	class="backdrop"
	role="dialog"
	aria-modal="true"
	aria-labelledby={titleId}
	tabindex="-1"
	{@attach restoreFocus}
	onclick={(event) => {
		if (event.target === event.currentTarget) onclose();
	}}
	onkeydown={() => {}}
>
	<div class={['box', { wide }]}>
		<Button class="close" title="Close (Esc)" aria-label="Close" onclick={onclose}>✕</Button>
		<h2 id={titleId}>{title}</h2>
		<div class="body">{@render children()}</div>
		{#if actions}<div class="actions">{@render actions()}</div>{/if}
	</div>
</div>

<style>
	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 90;
		background: rgba(0, 0, 0, 0.6);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 16px;
	}
	.box {
		position: relative;
		background: var(--card);
		color: var(--text);
		border: 1px solid var(--gold);
		border-radius: 16px;
		box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
		width: min(560px, 100%);
		max-height: 88vh;
		overflow: auto;
		padding: 22px 20px 18px;
	}
	.wide {
		width: min(900px, 100%);
	}
	h2 {
		margin: 0 34px 12px 0;
		font-size: 18px;
		color: var(--gold);
	}
	.body {
		font-size: 14px;
		line-height: 1.5;
	}
	.actions {
		display: flex;
		gap: 10px;
		justify-content: flex-end;
		flex-wrap: wrap;
		margin-top: 16px;
	}
	/* :global: the button is ui/Button's own element */
	.box > :global(.close) {
		position: absolute;
		top: 10px;
		right: 10px;
		padding: 4px 10px;
		font-size: 14px;
	}
</style>
