<script lang="ts">
	// The two saving buttons beside Scan again: the report as a picture and a text, and the quick summary picture.
	import { Button } from '@agoldenhub/svelte-components';
	import { report } from '#lib/components/report/index.js';
	import { saveReport, saveSummary } from './actions.js';
	import { exportsState } from './exports.svelte.js';
	import { texts } from './texts.js';

	const off = $derived(!report.report || exportsState.busy !== null);
</script>

<Button variant="gold" disabled={off} title={texts.saveBothTitle} onclick={() => void saveReport()}>
	{texts.saveBoth}
</Button>
<Button disabled={off} title={texts.summaryTitle} onclick={() => void saveSummary()}>
	{texts.summary}
</Button>
