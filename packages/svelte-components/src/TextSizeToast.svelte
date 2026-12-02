<script lang="ts">
	/** "Text size 110%" for a moment after each change of the page's text size (@agoldenhub/page textSize) */
	interface Props {
		/** null: no change yet (nothing drawn); false: fading out */
		visible: boolean | null;
		/** the size now, e.g. `110%` */
		percent: string;
		label?: string;
	}

	let { visible, percent, label = 'Text size' }: Props = $props();
</script>

{#if visible !== null}
	<div class="text-size-toast" style:opacity={visible ? 1 : 0}>
		{label}
		{percent}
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
