<script lang="ts">
	// Settings → Window (the desktop app only): minimize / close to the system tray, ask before quitting, the app's folder
	// (TrayRows, @agoldenhub/svelte-components; a change the desktop app refuses is undone).
	import { Card, TrayRows, trayTexts } from '@agoldenhub/svelte-components';
	import { isFrench } from '#lib/texts.js';
	import { texts } from './texts.js';

	/** `heading`: false when the start setup shows its own title instead */
	let { heading = true }: { heading?: boolean } = $props();
</script>

<Card heading={heading ? texts.windowCard : undefined}>
	<TrayRows trayOpt={window.trayOpt} texts={trayTexts(isFrench)} undoRefused />
</Card>
