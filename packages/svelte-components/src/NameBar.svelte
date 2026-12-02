<!-- The name bar every aGolden app shows in the top-left corner of its window: its icon, "aGolden<name>", its version
     and the system it runs on; one button on the right ("Check for updates", or "Update to vX"). -->
<script lang="ts">
	import Button from './Button.svelte';
	import { type NameBarButton, platformName } from './name-bar.js';

	interface Props {
		/** what follows "aGolden" ("Hub", "Noise") */
		name: string;
		/** the app's icon, 24 px (a data: URL or an imported file) */
		icon: string;
		/** '' while unknown */
		version?: string;
		/** none: nothing on the right */
		button?: NameBarButton | null;
	}

	let { name, icon, version = '', button = null }: Props = $props();
	const platform = platformName(navigator.userAgent);
</script>

<div class="name-bar">
	<img alt="" width="24" height="24" src={icon} />
	<span>a<span class="golden">Golden</span>{name}</span>
	{#if version}<span class="version">v{version}</span>{/if}
	<span class="platform">{platform}</span>
	<span class="right">
		{#if button}
			<Button
				variant={button.gold ? 'gold' : 'ghost'}
				class="check"
				disabled={button.disabled}
				style="opacity: {button.faded ? 0 : 1}"
				onclick={button.onclick}
			>
				{button.label}
			</Button>
		{/if}
	</span>
</div>

<style>
	.name-bar {
		--name-bar-button-line: rgba(128, 128, 128, 0.45);
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 8px;
		box-sizing: border-box;
		padding: 0 0 10px;
		font:
			800 18px/1.2 system-ui,
			-apple-system,
			'Segoe UI',
			Roboto,
			sans-serif;
		letter-spacing: 0.1px;
		color: #f3ecdc;
		position: relative;
		z-index: 2;
		/* 10px and 8px from the window's corner on screen, whatever the text size (the page zoom) is */
		margin: calc(8px / var(--text-zoom, 1)) 0 0 calc(10px / var(--text-zoom, 1));
	}
	/* on a light page the text is dark and the gold darker, so every part stays readable; the theme is set on <html> */
	:global(html[data-agtheme='light']) .name-bar {
		--name-bar-button-line: rgba(0, 0, 0, 0.28);
		color: #17120b;
	}
	img {
		border-radius: 6px;
		display: block;
	}
	.golden {
		color: var(--gold);
	}
	.version {
		font-size: 12px;
		font-weight: 700;
		color: var(--gold);
		border: 1px solid var(--gold-line);
		border-radius: 999px;
		padding: 2px 8px;
	}
	.platform {
		font-size: 12px;
		font-weight: 600;
		color: inherit;
		opacity: 0.7;
	}
	.right {
		margin-left: auto;
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}
	/* the button is Button's own element, so :global */
	.right > :global(.check) {
		padding: 7px 12px;
		border-radius: 9px;
		font-size: 13px;
		transition: opacity 0.3s;
	}
	.right > :global(.check:not(.gold)) {
		border-color: var(--name-bar-button-line);
		color: inherit;
	}
</style>
