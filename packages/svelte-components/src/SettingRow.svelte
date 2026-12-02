<script lang="ts">
	import type { Snippet } from 'svelte';

	/** a Settings row: name (with an explanation under it) on the left, its control on the right.
	 * line: the app's own rows in Settings (bold name, a rule under each), in the same look (.sw, .t) as the rows
	 * the desktop app adds under them */
	interface Props {
		title: string;
		hint?: string;
		line?: boolean;
		children?: Snippet;
	}

	let { title, hint, line = false, children }: Props = $props();
</script>

{#if line}
	<div class="sw">
		<div class="t"><b>{title}</b><small>{hint}</small></div>
		{@render children?.()}
	</div>
{:else}
	<div class="ag-row">
		<div class="ag-t">
			{title}{#if hint}<small>{hint}</small>{/if}
		</div>
		{@render children?.()}
	</div>
{/if}

<style>
	.ag-row {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 0;
		flex-wrap: wrap;
	}
	.ag-t {
		flex: 1;
		min-width: 180px;
		font-size: 15px;
	}
	.ag-t small {
		display: block;
		color: var(--dim, #9aa1ad);
		font-size: 12.5px;
		margin-top: 2px;
	}
	/* every line keeps its rule, the last one too: more rows follow (the tray switches, the cards below) */
	.sw {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 0;
		border-bottom: 1px solid var(--line);
	}
	.t {
		flex: 1;
		min-width: 0;
	}
	.t b {
		display: block;
		font-size: 17px;
	}
	.t small {
		display: block;
		color: var(--muted);
		font-size: 13.5px;
	}
</style>
