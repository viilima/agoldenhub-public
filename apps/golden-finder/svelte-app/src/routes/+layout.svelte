<script lang="ts">
	import type { Snippet } from 'svelte';
	// first paint (the saved theme), then the aGolden themes and the page-wide rules every page shares; the app's own
	// page-wide CSS goes after them
	import '#lib/boot.js';
	import '@agoldenhub/svelte-components/theme.css';
	import '@agoldenhub/svelte-components/page.css';
	import '#lib/styles/finder.css';

	let { children }: { children: Snippet } = $props();
</script>

{@render children()}
