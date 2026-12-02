<script lang="ts">
	// A category's colour as a small round dot (log rows, the filter, the pie legend, timers, presets). Decoration: the
	// category's name is always written next to it.
	let { color }: { color: string } = $props();
</script>

<span class="dot" style:background={color} aria-hidden="true"></span>

<style>
	.dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		flex: none;
	}
</style>
