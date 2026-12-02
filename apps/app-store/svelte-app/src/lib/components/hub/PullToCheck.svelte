<script lang="ts">
	// pull down at the top to check (phone)
	import { PullToRefresh } from '@agoldenhub/svelte-components';
	import { checkAll } from './updating.js';
</script>

<PullToRefresh
	onrefresh={checkAll}
	pullText="Pull to check for updates"
	releaseText="Release to check for updates"
	busyText="Checking for updates…"
/>
