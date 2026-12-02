<!-- the start setup's full screen (the page shows it while `walkthrough.isOpen`): the language list (when the app asks
     for it and has more than one language), the welcome, one group of settings per step, then "All set" -->
<script lang="ts">
	import { veil } from '@agoldenhub/page';
	import Card from './Card.svelte';
	import { languageTexts } from './language-texts.js';
	import LanguagePicker from './LanguagePicker.svelte';
	import type { SetupTexts } from './setup-texts.js';
	import type { Walkthrough } from './walkthrough.svelte.js';

	interface Props {
		walkthrough: Walkthrough;
		texts: SetupTexts;
		/** reloads the page after a language is picked (tests pass their own) */
		reload?: () => void;
	}

	let { walkthrough, texts, reload }: Props = $props();
	const languageWords = languageTexts();

	const appName = document.title;

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape') return;
		event.preventDefault();
		walkthrough.back();
	}

	// while it is up: the first-open veil is lifted (it spares only this), and the page behind it doesn't scroll
	function takeOverPage() {
		veil(false);
		document.documentElement.style.overflow = 'hidden';
		return () => {
			document.documentElement.style.overflow = '';
		};
	}

	// each new screen starts at the top, with Next ready to be pressed
	// (the screen's index is an argument so that the attachment runs again with each new screen)
	const scrollToTop = (index: number) => (body: HTMLElement) => {
		if (index >= 0) body.scrollTop = 0;
	};
	const focusNext = (index: number) => (button: HTMLElement) => {
		if (index >= 0) button.focus({ preventScroll: true });
	};
</script>

<!-- svelte-ignore a11y_interactive_supports_focus (only catches Escape from what is focused inside) -->
<div id="ag-setup-o" role="dialog" aria-label={texts.title} {onkeydown} {@attach takeOverPage}>
	<div class="header">
		<b>{texts.title}</b><span class="count">
			{texts.step}{walkthrough.index + 1}{texts.of}{walkthrough.count}
		</span><span class="dots">
			{#each { length: walkthrough.count }, dot (dot)}
				<i class={{ on: dot === walkthrough.index }}></i>
			{/each}
		</span>
	</div>

	<div class="content" {@attach scrollToTop(walkthrough.index)}>
		{#key walkthrough.index}
			{#if walkthrough.isLanguage}
				<h2>{languageWords.heading}</h2>
				<Card>
					<LanguagePicker
						texts={languageWords}
						beforeReload={() => {
							walkthrough.resumeAfterReload();
						}}
						{...reload ? { reload } : {}}
					/>
				</Card>
			{:else if walkthrough.isWelcome}
				<h2>{texts.welcome}{appName}</h2>
				<p>{texts.hello}</p>
				<p>{texts.updated}</p>
				<p>{texts.again}</p>
			{:else if walkthrough.step}
				{@const step = walkthrough.step}
				<h2>{step.title}</h2>
				{#if step.boxed}
					<Card><step.component /></Card>
				{:else}
					<step.component heading={false} />
				{/if}
			{:else}
				<h2>{texts.allSet}</h2>
				<p>{texts.allSetWhy}</p>
				<p>{texts.again}</p>
			{/if}
		{/key}
	</div>

	<div class="footer">
		<button
			type="button"
			class="skip"
			hidden={walkthrough.isLast}
			onclick={() => {
				walkthrough.close();
			}}
		>
			{texts.skip}
		</button><span class="spacer"></span><button
			type="button"
			class="back"
			hidden={walkthrough.isFirst}
			onclick={() => {
				walkthrough.back();
			}}
		>
			{texts.back}
		</button><button
			type="button"
			class="next"
			{@attach focusNext(walkthrough.index)}
			onclick={() => {
				walkthrough.next();
			}}
		>
			{walkthrough.isWelcome ? texts.start : walkthrough.isLast ? texts.done : texts.next}
		</button>
	</div>
</div>

<style>
	#ag-setup-o {
		/* the first-open veil (page.css) hides everything else in the page */
		visibility: visible;
		position: fixed;
		inset: 0;
		z-index: 2147483000;
		background: var(--bg, #14161a);
		color: var(--text, #eceef2);
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}
	.header {
		padding: 14px 16px 8px;
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
		border-bottom: 1px solid var(--line, #2c3038);
	}
	.header b {
		color: #e2b13c;
		font:
			700 13px/1.3 system-ui,
			-apple-system,
			'Segoe UI',
			sans-serif;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.count {
		flex: 1;
		opacity: 0.7;
		font:
			13px/1.3 system-ui,
			-apple-system,
			'Segoe UI',
			sans-serif;
	}
	.dots {
		display: flex;
		gap: 5px;
	}
	.dots i {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--line, #2c3038);
	}
	.dots i.on {
		background: var(--gold, #e3b341);
	}
	.content {
		flex: 1;
		overflow: auto;
		padding: 16px;
		max-width: 900px;
		width: 100%;
		margin: 0 auto;
		box-sizing: border-box;
	}
	/* :global: headings and paragraphs inside the borrowed settings cards (other components' elements) read like the
     setup's own text while they are on this screen */
	#ag-setup-o .content :global(h2) {
		margin: 4px 0 10px;
		font-size: 22px;
	}
	#ag-setup-o .content :global(p) {
		opacity: 0.85;
		line-height: 1.5;
		margin: 0 0 10px;
	}
	#ag-setup-o .content > h2 {
		margin: 4px 0 10px;
		color: var(--text, #eceef2);
		font:
			700 22px/1.3 system-ui,
			-apple-system,
			'Segoe UI',
			sans-serif;
	}
	#ag-setup-o .content > p {
		font:
			14px/1.5 system-ui,
			-apple-system,
			'Segoe UI',
			sans-serif;
		color: var(--text, #eceef2);
		opacity: 0.85;
		margin: 0 0 10px;
	}
	.footer {
		display: flex;
		gap: 8px;
		align-items: center;
		flex-wrap: nowrap;
		padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
		border-top: 1px solid var(--line, #2c3038);
		max-width: 900px;
		width: 100%;
		margin: 0 auto;
		box-sizing: border-box;
	}
	@media (max-width: 440px) {
		.footer {
			flex-wrap: wrap;
		}
	}
	.spacer {
		flex: 1 1 auto;
		min-width: 8px;
	}
	/* Next / Start / Done gold, Back outlined, Skip a plain link on the left; nothing moves or changes size on hover */
	.footer button {
		box-sizing: border-box;
		margin: 0;
		min-height: 40px;
		border-radius: 8px;
		font:
			600 14px/1.2 system-ui,
			-apple-system,
			'Segoe UI',
			sans-serif;
		cursor: pointer;
		transition:
			background-color 0.15s,
			color 0.15s,
			border-color 0.15s;
		outline: none;
		flex: 0 0 auto;
		white-space: nowrap;
	}
	.footer button:focus-visible {
		outline: 2px solid #e2b13c;
		outline-offset: 2px;
	}
	.footer .next {
		min-width: 120px;
		padding: 9px 20px;
		background: #e2b13c;
		color: #1a1406;
		border: 1px solid #e2b13c;
	}
	.footer .next:hover,
	.footer .next:active {
		background: #ebbd4f;
		border-color: #ebbd4f;
	}
	.footer .back {
		min-width: 96px;
		padding: 9px 20px;
		background: transparent;
		color: var(--text, #e8e8e8);
		border: 1px solid var(--line, #3a3f48);
	}
	.footer .back:hover,
	.footer .back:active {
		border-color: #e2b13c;
	}
	.footer .skip {
		min-width: 0;
		padding: 9px 4px;
		background: transparent;
		border: 1px solid transparent;
		color: var(--dim, #9aa1ad);
		text-decoration: underline;
		font-weight: 500;
	}
	.footer .skip:hover,
	.footer .skip:active {
		color: var(--text, #e8e8e8);
	}
</style>
