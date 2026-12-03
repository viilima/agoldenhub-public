<script lang="ts">
	// A category's Delete: the first tap asks "Tap again", the second (within a few seconds) deletes it.
	import { onDestroy } from 'svelte';
	import { Button, PressToConfirm } from '@agoldenhub/svelte-components';
	import { deleteCategory } from './actions.js';
	import { CONFIRM_MS } from './presets.js';
	import { texts } from './texts.js';

	let { id }: { id: string } = $props();

	const confirm = new PressToConfirm(2, CONFIRM_MS);
	onDestroy(() => {
		confirm.disarm();
	});
</script>

<Button
	size="small"
	variant="danger"
	class={confirm.isArmed ? 'armed' : undefined}
	onclick={() => {
		if (confirm.press()) deleteCategory(id);
	}}
>
	{confirm.isArmed ? texts.tapAgain : texts.delete}
</Button>
