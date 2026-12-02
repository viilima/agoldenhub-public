<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import Button from './Button.svelte';

	/** a message at the bottom of the screen; with `onclose` it stays clickable and has a ✕ */
	interface Props extends HTMLAttributes<HTMLDivElement> {
		message: string;
		shown: boolean;
		onclose?: (() => void) | undefined;
	}

	let { message, shown, onclose, ...rest }: Props = $props();
</script>

<div class={['toast', shown && 'show', onclose && 'closable']} role="status" {...rest}>
	{#if onclose}<span>{message}</span><Button
			class="close"
			title="Close"
			aria-label="Close"
			onclick={onclose}
		>
			✕
		</Button>{:else}{message}{/if}
</div>

<style>
	.toast {
		position: fixed;
		left: 16px;
		right: 16px;
		bottom: 20px;
		max-width: 560px;
		margin: 0 auto;
		background: var(--card2);
		color: var(--text);
		border: 1px solid var(--line);
		border-radius: 12px;
		padding: 12px 14px;
		opacity: 0;
		transform: translateY(10px);
		transition: 0.2s;
		pointer-events: none;
		z-index: 50;
	}
	.show {
		opacity: 1;
		transform: none;
	}
	.closable {
		pointer-events: auto;
		display: flex;
		align-items: center;
		gap: 10px;
		border-color: var(--gold);
	}
	.closable > span {
		flex: 1;
	}
	.toast > :global(.close) {
		font-size: 13px;
		padding: 2px 9px;
		flex: none;
	}
</style>
