<script lang="ts">
	// aGoldenSpecs's screen: the report (the frame with tabs and Settings comes with its own feature).
	import { textSize } from '@agoldenhub/page';
	import { onMount } from 'svelte';
	import { call, hasHost, onCallDone } from '#lib/bridge.js';
	import { report, ReportPanel, scan } from '#lib/components/report/index.js';
	import { hostInfo } from '#lib/state/index.js';

	report.load();

	onMount(() => {
		window.hubDone = onCallDone;
		const stopTextSize = textSize.start();
		if (hasHost())
			void call('info')
				.then((answer) => {
					hostInfo.receive(answer);
				})
				.catch(() => undefined);
		void scan();
		return () => {
			stopTextSize();
		};
	});
</script>

<main>
	<ReportPanel />
</main>

<style>
	main {
		max-width: 1200px;
		margin: 0 auto;
		padding: 14px 16px 40px;
	}
</style>
