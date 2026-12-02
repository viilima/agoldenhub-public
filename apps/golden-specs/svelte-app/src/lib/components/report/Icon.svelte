<script lang="ts">
	// One of the parts' line drawings, in the text's colour.
	import type { IconName } from '#lib/contract/index.js';
	import { ICON_PATHS } from './icons.js';

	let { name, size = 22 }: { name: IconName; size?: number } = $props();
</script>

<svg
	viewBox="0 0 24 24"
	width={size}
	height={size}
	fill="none"
	stroke="currentColor"
	stroke-width="1.7"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	<path d={ICON_PATHS[name]} />
</svg>
