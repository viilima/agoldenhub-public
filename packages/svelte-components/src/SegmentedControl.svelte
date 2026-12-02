<script lang="ts" generics="T extends string">
	import type { HTMLAttributes } from 'svelte/elements';

	/**
	 * a row of buttons, at most one of them chosen: the app list's view switch ("view"), the theme picker ("theme"), a
	 * full-width row of choices ("wide")
	 */
	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'role' | 'onselect'> {
		options: readonly { value: T; label: string; disabled?: boolean; title?: string }[];
		/** the chosen one; null: none is */
		value: T | null;
		onselect: (value: T) => void;
		label: string;
		variant?: 'view' | 'theme' | 'wide';
		/** 'locked': dark red; 'warn': the chosen one orange */
		tone?: 'plain' | 'locked' | 'warn';
	}

	let {
		options,
		value,
		onselect,
		label,
		variant = 'view',
		tone = 'plain',
		...rest
	}: Props = $props();
</script>

<div class={[variant, tone]} role="group" aria-label={label} {...rest}>
	{#each options as option (option.value)}
		<button
			type="button"
			class={{ on: option.value === value }}
			aria-pressed={option.value === value}
			disabled={option.disabled}
			title={option.title || undefined}
			onclick={() => {
				onselect(option.value);
			}}
		>
			{option.label}
		</button>
	{/each}
</div>

<style>
	div {
		display: inline-flex;
		overflow: hidden;
		flex: none;
		border: 1px solid var(--line);
	}
	button {
		font: inherit;
		font-weight: 600;
		border: 0;
		border-radius: 0;
		cursor: pointer;
		white-space: nowrap;
	}
	button:disabled {
		cursor: default;
		opacity: 0.4;
	}
	button + button {
		border-left: 1px solid var(--line);
	}
	.view {
		border-radius: 11px;
	}
	.view button {
		background: var(--card);
		color: var(--muted);
		padding: 8px 12px;
		font-size: 13.5px;
	}
	.view button.on {
		background: var(--gold);
		color: var(--ink);
	}
	.theme {
		border-radius: 8px;
	}
	.theme button {
		background: transparent;
		color: var(--text);
		padding: 7px 13px;
		font-size: 14px;
	}
	.theme button.on {
		background: var(--gold);
		color: var(--ink);
	}
	.wide {
		display: flex;
		flex-wrap: wrap;
		width: 100%;
		border-radius: 10px;
	}
	.wide button {
		flex: 1 1 4.5rem;
		background: var(--card2);
		color: var(--text);
		padding: 8px 10px;
		font-size: 14px;
	}
	.wide button.on {
		background: var(--gold);
		color: var(--ink);
	}
	.locked {
		border-color: var(--bad);
	}
	.locked button {
		color: var(--bad);
	}
	.locked button.on {
		background: var(--bad);
		color: var(--card);
	}
	.warn button.on {
		background: var(--warn);
		color: var(--card);
	}
</style>
