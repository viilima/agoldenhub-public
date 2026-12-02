<script lang="ts">
	import { TrayRows } from '@agoldenhub/svelte-components';
	import { load, SettingsRows } from '#lib/components/hub/index.js';
</script>

<!-- the app's own settings rows, then what the desktop app adds under them -->
<SettingsRows />
<TrayRows
	trayOpt={window.trayOpt}
	onchange={() => {
		void load(false);
	}}
/>
