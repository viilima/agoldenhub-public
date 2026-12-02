<script lang="ts">
	// The top of the window: the name bar (icon, name, version, system) with Check for updates or Update to vX, and
	// under it what the last check said.
	import { NameBar, type NameBarButton } from '@agoldenhub/svelte-components';
	import ICON from '#lib/assets/name-bar.png';
	import { hostInfo } from '#lib/state/index.js';
	import { checkFromButton, install } from './actions.js';
	import { texts } from './texts.js';
	import { checkButton, updateLine } from './updates.svelte.js';

	const version = $derived(hostInfo.version.replace(/\.0$/, ''));
	const button = $derived.by((): NameBarButton | null => {
		// a plain browser can't update
		if (hostInfo.platform === 'web') return null;
		if (updateLine.latest)
			return {
				label: texts.updateTo(updateLine.latest),
				gold: true,
				disabled: updateLine.busy,
				onclick: () => void install()
			};
		// a phone pulls down to check: its button shows only while a check runs or says how it went
		if (hostInfo.platform === 'android' && checkButton.resting) return null;
		return {
			label: checkButton.label,
			disabled: checkButton.busy || updateLine.busy,
			faded: checkButton.faded,
			onclick: () => void checkFromButton()
		};
	});
</script>

<NameBar name="Noise" icon={ICON} {version} {button} />
{#if hostInfo.platform !== 'web'}
	<p class="msg" role="status">{updateLine.message}</p>
{/if}

<style>
	.msg {
		margin: 0 0 12px;
		min-height: 1.2em;
		text-align: center;
		font-size: 0.85rem;
		color: var(--muted);
	}
</style>
