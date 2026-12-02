<script lang="ts">
	import type { Snippet } from 'svelte';
	import Button from './Button.svelte';
	import Modal from './Modal.svelte';

	/** a yes / no question in the app's own pop-up; anything but the confirm button answers no */
	interface Props {
		title: string;
		/** the gold button's words: what saying yes does ("Turn it on") */
		confirmText: string;
		cancelText?: string;
		/** true for the confirm button; Cancel, ✕, Esc or a click outside give false */
		onanswer: (yes: boolean) => void;
		children: Snippet;
	}

	let { title, confirmText, cancelText = 'Cancel', onanswer, children }: Props = $props();

	// Cancel has the focus: Enter alone never turns anything on. After the pop-up has noted what had the focus before.
	function focusFirst(button: HTMLElement) {
		queueMicrotask(() => {
			button.focus();
		});
	}
</script>

<Modal
	{title}
	onclose={() => {
		onanswer(false);
	}}
>
	{@render children()}
	{#snippet actions()}
		<Button
			onclick={() => {
				onanswer(false);
			}}
			{@attach focusFirst}
		>
			{cancelText}
		</Button><Button
			variant="gold"
			onclick={() => {
				onanswer(true);
			}}
		>
			{confirmText}
		</Button>
	{/snippet}
</Modal>
