<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';

	interface Props extends HTMLAttributes<HTMLDivElement> {
		highlighted?: boolean;
		heading?: string | undefined;
		children?: Snippet;
	}

	let { highlighted = false, heading, class: extraClass, children, ...rest }: Props = $props();
</script>

<div class={['card', highlighted && 'upd', extraClass]} {...rest}>
	{#if heading}<div class="sec">{heading}</div>{/if}
	{@render children?.()}
</div>

<style>
	/* :where, so a caller's own class (AppCard's layouts) wins whatever the order of the style sheets */
	:where(.card) {
		background: var(--card);
		border: 1px solid var(--line);
		border-radius: 16px;
		padding: 14px 16px;
		margin-bottom: 10px;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.card.upd {
		border-color: var(--gold);
	}
	.sec {
		font-size: 12px;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--gold);
		margin: 16px 2px 6px;
	}
	.sec:first-child {
		margin-top: 0;
	}
</style>
