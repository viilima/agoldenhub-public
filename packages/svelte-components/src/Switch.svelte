<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	/** an on/off switch */
	interface Props extends Omit<HTMLInputAttributes, 'checked'> {
		checked?: boolean;
		label?: string;
		small?: boolean;
	}

	let { checked = $bindable(false), label, small = false, ...rest }: Props = $props();
</script>

<label class={['tg', small && 'sm']}>
	<input type="checkbox" aria-label={label} bind:checked {...rest} /><i></i>
</label>

<style>
	.tg {
		position: relative;
		width: 48px;
		height: 28px;
		flex: none;
	}
	input {
		opacity: 0;
		width: 0;
		height: 0;
	}
	i {
		position: absolute;
		inset: 0;
		background: #3a4250;
		border-radius: 20px;
		transition: 0.2s;
		cursor: pointer;
	}
	i::before {
		content: '';
		position: absolute;
		width: 22px;
		height: 22px;
		left: 3px;
		top: 3px;
		background: #fff;
		border-radius: 50%;
		transition: 0.2s;
	}
	input:checked + i {
		background: var(--gold);
	}
	input:checked + i::before {
		transform: translateX(20px);
	}
	input:focus-visible + i {
		outline: 2px solid var(--gold);
		outline-offset: 2px;
	}
	.sm {
		width: 40px;
		height: 22px;
	}
	.sm i::before {
		width: 16px;
		height: 16px;
	}
	.sm input:checked + i::before {
		transform: translateX(18px);
	}
</style>
