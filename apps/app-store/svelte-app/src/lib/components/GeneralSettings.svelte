<script lang="ts">
	import { SettingsRows } from '#lib/components/hub/index.js';
	import TrayRows from './TrayRows.svelte';
</script>

<!-- the app's own settings rows, then what the desktop app adds under them -->
<SettingsRows />
<TrayRows />
