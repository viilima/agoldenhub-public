<!-- Settings → Language: the language in use (in its own language) on a button that opens the list under it; open or
     folded is remembered on this device (`ag-lang-open`, the released apps' key). Shown only when there is more than
     one language. -->
<script lang="ts">
	import {
		chosenLanguage,
		hasLanguageChoice,
		LANGUAGE_NAMES,
		systemLocale
	} from '@agoldenhub/i18n';
	import { read, write } from '@agoldenhub/page';
	import Card from './Card.svelte';
	import LanguagePicker from './LanguagePicker.svelte';
	import { languageTexts, type LanguageTexts, systemKind } from './language-texts.js';

	interface Props {
		/** false when the start setup shows its own title instead */
		heading?: boolean;
		texts?: LanguageTexts;
		/** reloads the page (tests pass their own) */
		reload?: () => void;
	}

	let { heading = true, texts = languageTexts(), reload }: Props = $props();

	const OPEN_KEY = 'ag-lang-open';
	let open = $state(read(OPEN_KEY) === '1');
	/** the search box takes the focus when the user opens the list, not when it was left open */
	let opened = $state(false);

	const chosen = chosenLanguage();
	const current = $derived(
		chosen === 'system'
			? {
					name: `${texts.sameAs[systemKind(navigator.userAgent)]} (${LANGUAGE_NAMES[systemLocale()].own})`,
					lang: undefined
				}
			: { name: LANGUAGE_NAMES[chosen].own, lang: chosen }
	);

	function toggle(): void {
		open = !open;
		opened = open;
		write(OPEN_KEY, open ? '1' : '0');
	}
</script>

{#if hasLanguageChoice}
	<Card heading={heading ? texts.heading : undefined}>
		<button type="button" class="menu" aria-expanded={open} onclick={toggle}>
			<span class="current" lang={current.lang}>{current.name}</span>
			<span class="arrow" aria-hidden="true">{open ? '▾' : '▸'}</span>
		</button>
		{#if open}
			<div class="panel">
				<LanguagePicker {texts} {...reload ? { reload } : {}} focusSearch={opened} />
			</div>
		{/if}
	</Card>
{/if}

<style>
	.menu {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		box-sizing: border-box;
		text-align: left;
		padding: 10px 12px;
		border-radius: 8px;
		font: inherit;
		cursor: pointer;
		margin: 0;
		background: transparent;
		color: inherit;
		border: 1px solid var(--line, #33373f);
	}
	.current {
		flex: 1;
		font-weight: 600;
	}
	.arrow {
		opacity: 0.7;
	}
	.panel {
		margin-top: 10px;
	}
</style>
