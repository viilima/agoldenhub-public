<script lang="ts">
	/** `width`: how far along, as a CSS length ("40%"); `size`: 6px (small) or 8px (large) tall */
	let { width, size = 'small' }: { width: string; size?: 'small' | 'large' } = $props();
</script>

<div class={['bar', size]}><i style:width></i></div>

<style>
	.bar {
		background: var(--well);
		border-radius: 6px;
		overflow: hidden;
		height: 6px;
	}
	.large {
		height: 8px;
	}
	i {
		display: block;
		height: 100%;
		background: var(--gold);
		transition: width 0.2s;
	}
</style>
