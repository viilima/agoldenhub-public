<script lang="ts">
	// Settings → History: the switch (off at first); turning it off asks whether to delete what is kept.
	import { Card, ConfirmDialog, SettingRow, Switch } from '@agoldenhub/svelte-components';
	import { options } from '#lib/components/options/index.js';
	import { setKeeping } from './actions.js';
	import { texts } from './texts.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();

	/** the question on screen: how many are kept, and where the answer goes */
	let question = $state<{ n: number; answer: (yes: boolean) => void } | null>(null);
	const ask = (n: number): Promise<boolean> =>
		new Promise((answer) => {
			question = { n, answer };
		});
</script>

<Card heading={heading ? texts.heading : undefined}>
	<SettingRow line title={texts.keep.title} hint={texts.keep.hint}>
		<Switch
			label={texts.keep.title}
			checked={options.current.hist}
			onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
				void setKeeping(event.currentTarget.checked, ask);
			}}
		/>
	</SettingRow>
</Card>
{#if question}
	<ConfirmDialog
		title={texts.askTitle}
		confirmText={texts.deleteThem}
		cancelText={texts.keepThem}
		onanswer={(yes: boolean) => {
			question?.answer(yes);
			question = null;
		}}
	>
		<p>{texts.askDelete(question.n)}</p>
	</ConfirmDialog>
{/if}
