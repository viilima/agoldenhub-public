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
	// set while the modal goes away, so the dialog's own close event does not call onclose again
	let leaving = false;

	// the native modal dialog: the page behind turns inert, Tab stays inside, Esc fires `cancel`, the focus moves in.
	// On the way out the focus goes back to whatever had it before (the dialog may already be off the page by then).
	function showModal(dialog: HTMLDialogElement) {
		const before = document.activeElement;
		dialog.showModal();
		return () => {
			leaving = true;
			if (dialog.open) dialog.close();
			if (before instanceof HTMLElement || before instanceof SVGElement) before.focus();
		};
	}
</script>

<dialog
	aria-labelledby={titleId}
	{@attach showModal}
	oncancel={(event) => {
		// the owner closes it by no longer rendering it
		event.preventDefault();
		onclose();
	}}
	onclose={() => {
		// Chromium closes without `cancel` after a second Esc with no click in between
		if (!leaving) onclose();
	}}
	onkeydown={(event) => {
		// Esc is this dialog's: page-wide Esc handlers (closing a tile, clearing the search) don't see it
		if (event.key === 'Escape') event.stopPropagation();
	}}
	onclick={(event) => {
		// the dialog has no padding, so only a click on ::backdrop lands on the dialog itself
		if (event.target === event.currentTarget) onclose();
	}}
>
	<div class={['box', { wide }]}>
		<Button class="close" title="Close (Esc)" aria-label="Close" onclick={onclose}>✕</Button>
		<h2 id={titleId}>{title}</h2>
		<div class="body">{@render children()}</div>
		{#if actions}<div class="actions">{@render actions()}</div>{/if}
	</div>
</dialog>

<style>
	/* only a frame for .box: the browser centres it in the top layer */
	dialog {
		padding: 0;
		border: 0;
		background: transparent;
		color: inherit;
		max-width: none;
		max-height: none;
		overflow: visible;
	}
	dialog::backdrop {
		background: rgba(0, 0, 0, 0.6);
	}
	.box {
		position: relative;
		background: var(--card);
		color: var(--text);
		border: 1px solid var(--gold);
		border-radius: 16px;
		box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
		width: min(560px, 100vw - 32px);
		max-height: 88vh;
		overflow: auto;
		padding: 22px 20px 18px;
	}
	.wide {
		width: min(900px, 100vw - 32px);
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
