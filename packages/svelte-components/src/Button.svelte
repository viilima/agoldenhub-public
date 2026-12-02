<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	interface Props extends HTMLButtonAttributes {
		variant?: 'plain' | 'gold' | 'ghost' | 'link' | 'danger' | 'stop' | 'mini';
		/** small: the plain button at a smaller text size (Settings cards); large: a card's one big action, full width */
		size?: 'small' | 'large';
		children: Snippet;
	}

	let { variant = 'plain', size, class: extraClass, children, ...rest }: Props = $props();
</script>

<button type="button" class={[variant !== 'plain' && variant, size, extraClass]} {...rest}>
	{@render children()}
</button>

<style>
	button {
		font: inherit;
		font-weight: 600;
		font-size: 14.5px;
		border: 1px solid var(--line);
		background: var(--card2);
		color: var(--text);
		border-radius: 11px;
		padding: 8px 13px;
		cursor: pointer;
		white-space: nowrap;
		display: inline-block;
	}
	.small {
		font-size: 13.5px;
	}
	.large {
		width: 100%;
		padding: 12px;
		font-size: 1.05rem;
	}
	/* the small buttons of the update log and the Settings rows */
	.mini {
		font-size: 12.5px;
		padding: 4px 10px;
		margin: 4px 4px 0 0;
		border-radius: 8px;
	}
	.mini:hover {
		border-color: var(--gold);
	}
	.gold {
		background: var(--gold);
		border-color: var(--gold);
		color: var(--ink);
	}
	/* no fill: an outline that turns gold on hover (Back, Check for updates) */
	.ghost {
		background: transparent;
	}
	.ghost:hover {
		border-color: var(--gold);
	}
	/* an underlined text link (Skip) */
	.link {
		background: transparent;
		border-color: transparent;
		color: var(--dim);
		font-weight: 500;
		text-decoration: underline;
	}
	.link:hover {
		color: var(--text);
	}
	.danger {
		color: var(--bad);
		border-color: color-mix(in srgb, var(--bad) 35%, transparent);
	}
	.stop {
		background: #d93a32;
		border-color: #d93a32;
		color: #fff;
		font-weight: 700;
	}
	.stop:hover {
		background: #e84b43;
	}
	button:disabled {
		opacity: 0.5;
	}
</style>
