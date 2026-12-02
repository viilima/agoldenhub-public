<!-- The name bar (shared: @agoldenhub/svelte-components) with "Check for updates", and under it the hub's version
     line. -->
<script lang="ts">
	import { NameBar } from '@agoldenhub/svelte-components';
	import ICON from '#lib/assets/brand/name-bar.png';
	import { checkButton, hub } from '#lib/state/index.js';
	import { checkFromButton } from '#lib/components/hub/index.js';

	// a space holds the line's height until the first answer; then it shows only what the name bar does not say
	const words = $derived(hub.hasList ? hub.versionLine : '\u00a0');
	// a phone has no button: it pulls down instead
	const onPhone = $derived(hub.hasList && hub.status.platform === 'android');
</script>

<NameBar
	name="Hub"
	icon={ICON}
	version={hub.version}
	button={onPhone
		? null
		: {
				label: checkButton.label,
				disabled: checkButton.busy,
				faded: checkButton.faded,
				onclick: () => void checkFromButton()
			}}
/>
<!-- the line above the title: on a phone how to check for updates -->
<div id="version-bar" hidden={!words}>{words}</div>

<style>
	#version-bar {
		text-align: center;
		font-size: 12.5px;
		color: var(--muted);
		padding: 10px 16px 0;
	}
</style>
