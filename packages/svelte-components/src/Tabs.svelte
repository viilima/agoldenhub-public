<script lang="ts" generics="T extends string">
	/** a full-width row of tab buttons, one of them chosen */
	interface Props {
		tabs: readonly { value: T; label: string }[];
		value: T;
		onselect: (value: T) => void;
		label?: string;
	}

	let { tabs, value, onselect, label }: Props = $props();
</script>

<div class="tabs" role="group" aria-label={label}>
	{#each tabs as tab (tab.value)}
		<button
			type="button"
			class={{ on: tab.value === value }}
			aria-pressed={tab.value === value}
			onclick={() => {
				onselect(tab.value);
			}}
		>
			{tab.label}
		</button>
	{/each}
</div>

<style>
	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-bottom: 12px;
	}
	button {
		flex: 1;
		font: inherit;
		font-weight: 600;
		font-size: 14.5px;
		background: var(--card);
		color: var(--dim);
		border: 1px solid var(--line);
		border-radius: 8px;
		padding: 10px 6px;
		cursor: pointer;
		white-space: nowrap;
	}
	button.on {
		background: var(--gold);
		color: var(--ink);
		border-color: var(--gold);
	}
</style>
