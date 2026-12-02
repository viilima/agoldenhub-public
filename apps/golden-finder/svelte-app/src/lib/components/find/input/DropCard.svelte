<script lang="ts">
	// Where a picture comes in: drop it (anywhere on the page: FindTab listens), choose a file, Paste, or a link.
	import { Button, TextInput } from '@agoldenhub/svelte-components';
	import { find } from '../state.svelte.js';
	import { chooseFile, goLink, pasteButton } from './actions.js';
	import { texts } from './texts.js';

	let picker: HTMLInputElement | undefined = $state();
</script>

<div class={['drop', { over: find.dragging }]}>
	<div class="big">{texts.dropTitle}</div>
	<p class="hint">{texts.dropHint}</p>
	<div class="row center">
		<Button variant="gold" onclick={() => picker?.click()}>{texts.choose}</Button>
		<Button variant="ghost" onclick={() => void pasteButton()}>{texts.paste}</Button>
	</div>
	<div class="row">
		<TextInput
			class="link"
			type="url"
			bind:value={find.link}
			placeholder={texts.linkPlaceholder}
			aria-label={texts.linkLabel}
			autocomplete="off"
			spellcheck={false}
			onkeydown={(event: KeyboardEvent) => {
				if (event.key === 'Enter' && !find.loading) void goLink();
			}}
		/>
		<Button
			variant="ghost"
			aria-label={texts.linkGoLabel}
			disabled={find.loading}
			onclick={() => void goLink()}
		>
			{texts.linkGo}
		</Button>
	</div>
	<input
		bind:this={picker}
		type="file"
		accept="image/*"
		hidden
		onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
			const input = event.currentTarget;
			const file = input.files?.[0];
			input.value = '';
			void chooseFile(file);
		}}
	/>
</div>

<style>
	.drop {
		border: 2px dashed var(--line);
		border-radius: 16px;
		background: var(--card);
		padding: 22px 18px;
		text-align: center;
	}
	.over {
		border-color: var(--gold);
	}
	.big {
		font-size: 1.25rem;
		font-weight: 700;
		color: var(--gold);
	}
	.center {
		justify-content: center;
	}
	.drop :global(.link) {
		flex: 1;
		min-width: 0;
	}
</style>
