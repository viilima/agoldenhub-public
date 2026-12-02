<script lang="ts" generics="T extends string">
	/** a row of buttons, one of them chosen: the app list's view switch ("view") and the theme picker ("theme") */
	interface Props {
		options: readonly { value: T; label: string }[];
		value: T;
		onselect: (value: T) => void;
		label: string;
		variant?: 'view' | 'theme';
	}

	let { options, value, onselect, label, variant = 'view' }: Props = $props();
</script>

<div class={variant} role="group" aria-label={label}>
	{#each options as option (option.value)}
		<button
			type="button"
			class={{ on: option.value === value }}
			aria-pressed={option.value === value}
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
</style>
