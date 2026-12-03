<script lang="ts">
	// The line at the bottom of the page: the version (on a phone, how to check for updates); "Preview" in a browser.
	import { hostInfo } from '#lib/state/index.js';
	import { texts } from './texts.js';

	const version = $derived(hostInfo.version.replace(/\.0$/, ''));
	const words = $derived(
		hostInfo.platform === 'web'
			? texts.footerWeb
			: !version
				? ''
				: hostInfo.platform === 'android'
					? texts.footerAndroid(version)
					: texts.footer(version)
	);
</script>

<footer>{words}</footer>

<style>
	footer {
		text-align: center;
		font-size: 0.8rem;
		color: var(--muted);
		padding: 16px 0 8px;
	}
</style>
