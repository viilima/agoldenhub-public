<script lang="ts">
	// The Specs tab: the device, the level picker, Scan again (and the buttons other features add, `actions`, with what
	// they show under them, `below`), the scan's state, then the report at that level.
	import { Button, Card, SegmentedControl } from '@agoldenhub/svelte-components';
	import type { Snippet } from 'svelte';
	import type { Report } from '#lib/contract/index.js';
	import { scan } from './actions.js';
	import Icon from './Icon.svelte';
	import MinimalCard from './MinimalCard.svelte';
	import { deviceIcon, deviceLine, minimalLines, visibleSections } from './model.js';
	import { type Level, LEVELS } from './presets.js';
	import { report } from './report.svelte.js';
	import SpecCard from './SpecCard.svelte';
	import { texts } from './texts.js';

	interface Props {
		/** buttons other features add beside Scan again */
		actions?: Snippet;
		/** what shows under the buttons, inside the card (the saved files' note) */
		below?: Snippet;
		onlevel?: (level: Level) => void;
		/** a scan started here brought a report */
		onscanned?: (report: Report) => void;
	}

	let { actions, below, onlevel, onscanned }: Props = $props();

	// the control takes text values: each level as its digit
	const options = LEVELS.map((level) => ({
		value: String(level),
		label: texts.levels[level] ?? ''
	}));
	const levelOf = (value: string): Level => LEVELS.find((l) => String(l) === value) ?? report.level;

	const shown = $derived(report.report);
	const statusText = $derived.by(() => {
		const s = report.status;
		if (s.kind === 'reading') return texts.reading;
		if (s.kind === 'again') return texts.readingAgain;
		if (s.kind === 'nothing') return texts.nothingTwice;
		if (s.kind === 'failed') return texts.failed(s.why);
		return '';
	});
</script>

<Card>
	<div class="hero">
		<div class="ic"><Icon name={deviceIcon(shown?.device.kind ?? '')} size={34} /></div>
		<div class="who">
			<b>{shown?.device.name || texts.thisDevice}</b>
			{#if shown}<span>{deviceLine(shown.device)}</span>{/if}
		</div>
	</div>
	<SegmentedControl
		{options}
		value={String(report.level)}
		label={texts.levelsLabel}
		variant="wide"
		onselect={(value: string) => {
			const level = levelOf(value);
			report.setLevel(level);
			onlevel?.(level);
		}}
	/>
	<div class="acts">
		{@render actions?.()}
		<Button
			variant="ghost"
			disabled={report.scanning}
			onclick={() =>
				void scan().then((read) => {
					if (read) onscanned?.(read);
				})}
		>
			{texts.scanAgain}
		</Button>
	</div>
	{@render below?.()}
</Card>

{#if statusText}<p class="msg" role="status">{statusText}</p>{/if}

{#if shown}
	<div class="report">
		{#if report.level === 0}
			<MinimalCard lines={minimalLines(shown)} />
		{:else}
			{#each visibleSections(shown, report.level) as section (section.id)}
				<SpecCard {section} />
			{/each}
		{/if}
	</div>
{/if}

<style>
	.hero {
		display: flex;
		align-items: center;
		gap: 14px;
		margin-bottom: 12px;
	}
	.ic {
		display: grid;
		place-items: center;
		width: 56px;
		height: 56px;
		border-radius: 14px;
		background: var(--well);
		border: 1px solid var(--gold-line);
		color: var(--gold);
		flex: none;
	}
	.who {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.who b {
		font-size: 1.2rem;
	}
	.who span {
		color: var(--muted);
		font-size: 0.9rem;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 12px;
	}
	.msg {
		color: var(--muted);
		margin: 4px 2px 10px;
	}
	.report {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr));
		gap: 10px;
		align-items: start;
	}
</style>
