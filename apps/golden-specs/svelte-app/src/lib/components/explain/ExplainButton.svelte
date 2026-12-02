<script lang="ts">
	// ✨ Explain it: the button beside Scan again (ReportPanel's `actions`); its answer shows in ExplainCard.
	import { Button } from '@agoldenhub/svelte-components';
	import { explainReport } from './actions.js';
	import { explain } from './explain.svelte.js';
	import { texts } from './texts.js';
</script>

<Button
	variant="ghost"
	title={texts.buttonTitle}
	disabled={explain.busy}
	onclick={() => void explainReport()}
>
	{texts.button}
</Button>
