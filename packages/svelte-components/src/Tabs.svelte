<script lang="ts" generics="T extends string">
	/**
	 * a full-width row of tab buttons, one of them chosen; a tab may carry a small badge (a count), which flashes while
	 * `alert` is on
	 */
	interface Props {
		tabs: readonly { value: T; label: string; badge?: string; alert?: boolean }[];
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
			{#if tab.badge}
				<span class={['badge', tab.alert && 'alert']} aria-hidden="true">{tab.badge}</span>
			{/if}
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
	.badge {
		display: inline-grid;
		place-items: center;
		min-width: 20px;
		height: 20px;
		margin-left: 6px;
		padding: 0 6px;
		border-radius: 999px;
		background: var(--gold);
		color: var(--ink);
		font-size: 11px;
		font-variant-numeric: tabular-nums;
	}
	button.on .badge {
		background: var(--ink);
		color: var(--gold);
	}
	.badge.alert {
		background: var(--bad);
		color: var(--card);
		animation: flash 0.5s ease-in-out infinite alternate;
	}
	@keyframes flash {
		to {
			opacity: 0.45;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.badge.alert {
			animation: none;
		}
	}
</style>
