<script lang="ts">
	import type { Snippet } from 'svelte';
	// first paint (theme, start-setup wait), then the few page-wide styles that code outside the components needs
	import '#lib/boot.js';
	import '@agoldenhub/svelte-components/theme.css';
	import '@agoldenhub/svelte-components/page.css';
	import '#lib/styles/base.css';
	import '#lib/styles/hub.css';

	let { children }: { children: Snippet } = $props();
</script>

{@render children()}
