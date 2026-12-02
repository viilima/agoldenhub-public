<!-- The name bar: the app's name, version and platform in the top-left corner of the window, and "Check for updates"
     on the right. -->
<script lang="ts">
	import ICON from '#lib/assets/brand/name-bar.png';
	import { checkButton, hub } from '#lib/state/index.js';
	import { checkFromButton } from '#lib/components/hub/index.js';

	const userAgent = navigator.userAgent;
	// the desktop app runs on Windows and Linux; 'Web' is the dev server in a plain browser
	const platform = /Android/i.test(userAgent)
		? 'Android'
		: !/Electron/i.test(userAgent)
			? 'Web'
			: /Windows/i.test(userAgent)
				? 'Windows'
				: 'Linux';

	// a space holds the line's height until the first answer; then it shows only what the name bar does not say
	const words = $derived(hub.hasList ? hub.versionLine : '\u00a0');

	// a phone has no button: it pulls down instead
	const onPhone = $derived(hub.hasList && hub.status.platform === 'android');
</script>

<div id="name-bar">
	<img alt="" width="24" height="24" src={ICON} />
	<span>a<span class="golden">Golden</span>Hub</span>
	{#if hub.version}<span class="version">v{hub.version}</span>{/if}
	<span class="platform">{platform}</span>
	<span class="right">
		<button
			type="button"
			class="check"
			hidden={onPhone}
			disabled={checkButton.busy}
			style:opacity={checkButton.faded ? 0 : 1}
			onclick={checkFromButton}
		>
			{checkButton.label}
		</button>
	</span>
</div>
<!-- the line above the title: on a phone how to check for updates -->
<div id="version-bar" hidden={!words}>{words}</div>

<style>
	#version-bar {
		text-align: center;
		font-size: 12.5px;
		color: var(--muted);
		padding: 10px 16px 0;
	}
	#name-bar {
		--name-bar-gold: #e3b341;
		--name-bar-badge-line: rgba(227, 179, 65, 0.45);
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
	:global(html[data-agtheme='light']) #name-bar {
		--name-bar-gold: #8a5a00;
		--name-bar-badge-line: rgba(138, 90, 0, 0.5);
		--name-bar-button-line: rgba(0, 0, 0, 0.28);
		color: #17120b;
	}
	img {
		border-radius: 6px;
		display: block;
	}
	.golden {
		color: var(--name-bar-gold);
	}
	.version {
		font-size: 12px;
		font-weight: 700;
		color: var(--name-bar-gold);
		border: 1px solid var(--name-bar-badge-line);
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
	.check {
		display: inline-block;
		white-space: nowrap;
		margin: 0;
		font:
			600 13px/1.2 system-ui,
			-apple-system,
			'Segoe UI',
			Roboto,
			sans-serif;
		padding: 7px 12px;
		border-radius: 9px;
		background: transparent;
		color: inherit;
		border: 1px solid var(--name-bar-button-line);
		cursor: pointer;
		width: auto;
		min-width: 0;
		box-shadow: none;
		transition: opacity 0.3s;
	}
</style>
