<script lang="ts">
	// A copy shown large: the picture itself from its site (no referer sent), its thumbnail when the site refuses.
	import { Modal } from '@agoldenhub/svelte-components';
	import { type Found, fmtPx } from '#lib/match/index.js';

	let { copy, onclose }: { copy: Found; onclose: () => void } = $props();

	let failed = $state(false);
</script>

<Modal title={`${fmtPx(copy.w, copy.h)} · ${copy.host}`} wide {onclose}>
	<img
		src={failed ? copy.thumb : copy.url}
		alt=""
		referrerpolicy="no-referrer"
		onerror={() => {
			failed = true;
		}}
	/>
</Modal>

<style>
	img {
		display: block;
		max-width: 100%;
		max-height: 75vh;
		margin: 0 auto;
		object-fit: contain;
	}
</style>
