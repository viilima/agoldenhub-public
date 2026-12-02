<script lang="ts">
	import { tabs } from '#lib/state/index.js';
	import type { Tab } from '#lib/state/tabs.svelte.js';
	import { Tabs } from '@agoldenhub/svelte-components';

	const TABS: { value: Tab; label: string }[] = [
		{ value: 'apps', label: 'Apps' },
		{ value: 'set', label: 'Settings' }
	];
</script>

<Tabs
	tabs={TABS}
	value={tabs.current}
	label="Screens"
	onselect={(tab: Tab) => {
		tabs.show(tab);
	}}
/>
