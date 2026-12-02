<!-- the language list (the start setup's first screen and Settings → Language): "Same as Windows (English)" first,
     then each language in its own language, with a search box above them -->
<script lang="ts">
	import {
		chooseLanguage,
		chosenLanguage,
		LANGUAGE_NAMES,
		type LanguageChoice,
		locales,
		systemLocale
	} from '@agoldenhub/i18n';
	import { fold, languageTexts, type LanguageTexts, systemKind } from './language-texts.js';

	interface Props {
		texts?: LanguageTexts;
		/** just before the page reloads in the new language */
		beforeReload?: () => void;
		/** reloads the page (tests pass their own) */
		reload?: () => void;
		/** the search box takes the focus when the list shows */
		focusSearch?: boolean;
	}

	let { texts = languageTexts(), beforeReload, reload, focusSearch = false }: Props = $props();

	let chosen = $state<LanguageChoice>(chosenLanguage());
	let query = $state('');

	const choices = $derived([
		{
			code: 'system' as const,
			name: `${texts.sameAs[systemKind(navigator.userAgent)]} (${LANGUAGE_NAMES[systemLocale()].own})`,
			lang: undefined,
			find: ''
		},
		...locales.map((code) => ({
			code,
			name: LANGUAGE_NAMES[code].own,
			lang: code,
			find: `${LANGUAGE_NAMES[code].english} ${code}`
		}))
	]);
	const words = $derived(fold(query.trim()));
	const shown = $derived(
		choices.filter(
			(choice) =>
				!words ||
				fold(
					`${choice.name} ${choice.find}${choice.code === 'system' ? ' system auto' : ''}`
				).includes(words)
		)
	);

	function choose(code: LanguageChoice): void {
		chosen = code;
		chooseLanguage(code, {
			...(beforeReload ? { beforeReload } : {}),
			...(reload ? { reload } : {})
		});
	}

	const focus = (input: HTMLInputElement) => {
		if (focusSearch) input.focus({ preventScroll: true });
	};
</script>

<input
	type="search"
	class="search"
	placeholder={texts.search}
	aria-label={texts.searchLabel}
	spellcheck="false"
	bind:value={query}
	{@attach focus}
/>
<div class="grid" role="radiogroup" aria-label={texts.heading}>
	{#each shown as choice (choice.code)}
		<button
			type="button"
			role="radio"
			class={{ on: choice.code === chosen, system: choice.code === 'system' }}
			aria-checked={choice.code === chosen}
			lang={choice.lang}
			onclick={() => {
				choose(choice.code);
			}}
		>
			{choice.name}
		</button>
	{/each}
</div>
{#if shown.length === 0}
	<div class="none">{texts.none}</div>
{/if}

<style>
	.search {
		box-sizing: border-box;
		width: 100%;
		margin: 2px 0 8px;
		padding: 8px 12px;
		border-radius: 8px;
		font: inherit;
		background: var(--well, var(--card2, #14161a));
		color: var(--text, #e8e8e8);
		border: 1px solid var(--line, #33373f);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
		grid-auto-rows: 46px;
		gap: 8px;
		margin: 4px 0;
	}
	.grid > button {
		box-sizing: border-box;
		height: 46px;
		display: flex;
		align-items: center;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		line-height: 1.2;
		text-align: left;
		padding: 9px 12px;
		border-radius: 8px;
		font: inherit;
		font-weight: 400;
		cursor: pointer;
		margin: 0;
		background: transparent;
		color: inherit;
		border: 1px solid rgba(127, 127, 127, 0.45);
	}
	.grid > button:hover {
		border-color: #e3b341;
	}
	.grid > button.on {
		background: #e3b341;
		color: #1b1503;
		border-color: #e3b341;
		font-weight: 700;
	}
	.grid > button.system {
		grid-column: 1 / -1;
	}
	.none {
		opacity: 0.7;
		font-size: 13px;
		margin: 4px 0;
	}
</style>
