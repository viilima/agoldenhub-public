<script lang="ts">
	import type { Snippet } from 'svelte';
	// the aGolden themes (colours, Dark / Light / AMOLED); the app's own page-wide CSS goes after it
	import '@agoldenhub/svelte-components/theme.css';

	let { children }: { children: Snippet } = $props();
</script>

{@render children()}
