<script lang="ts">
	import { textSize, toastState } from '#lib/state/index.js';
	import { Toast } from '@agoldenhub/svelte-components';
</script>

<Toast
	id="toast"
	message={toastState.message}
	shown={toastState.shown}
	onclose={toastState.closable
		? () => {
				toastState.close();
			}
		: undefined}
/>

<!-- "Text size 110%" for a moment after each change, on every tab -->
{#if textSize.toastVisible !== null}
	<div class="text-size-toast" style:opacity={textSize.toastVisible ? 1 : 0}>
		Text size {textSize.percent}
	</div>
{/if}

<style>
	.text-size-toast {
		position: fixed;
		left: 50%;
		bottom: 22px;
		transform: translateX(-50%);
		z-index: 2147483647;
		padding: 8px 16px;
		border-radius: 999px;
		background: #17120bee;
		color: #f6cd70;
		border: 1px solid #96702e;
		font:
			700 14px system-ui,
			sans-serif;
		pointer-events: none;
		transition: opacity 0.2s;
	}
</style>
