<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	interface Props extends HTMLInputAttributes {
		/** `bind:value` works, as on a plain input */
		value?: string | null;
	}

	let { value = $bindable(), class: extraClass, ...rest }: Props = $props();
</script>

<input class={extraClass} bind:value {...rest} />

<style>
	input {
		min-width: 0;
		padding: 9px 12px;
		border: 1px solid var(--field-line);
		border-radius: 11px;
		background: var(--field-bg);
		color: var(--text);
		font: inherit;
	}
	input:focus {
		outline: none;
		border-color: var(--gold);
	}
</style>
