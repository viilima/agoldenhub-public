<script lang="ts">
	// One pair of speakers: what is known about them, what to keep within, and their buttons.
	import { Button } from '@agoldenhub/svelte-components';
	import { hz } from '#lib/components/sound/format.js';
	import { speakers } from '#lib/state/index.js';
	import { editSpec, lookUp, remove, type SpecField, toggleEditing, use } from './actions.js';
	import { lookup } from './lookup.svelte.js';
	import { limitsOf, sustainedWatts } from './model.js';
	import type { Speaker } from './saved.js';
	import { texts } from './texts.js';

	let { speaker }: { speaker: Speaker } = $props();

	const inUse = $derived(speakers.inUseId === speaker.id);
	const limits = $derived(limitsOf(speaker));
	const watts = $derived(sustainedWatts(speaker));
	const lowFrom = $derived(
		limits.lowFrom.kind === 'spec'
			? texts.lowFromSpec(limits.low)
			: limits.lowFrom.kind === 'woofer'
				? texts.lowFromWoofer(limits.lowFrom.inches, limits.low)
				: texts.lowTypical
	);
	const facts = $derived.by(() => {
		const list: string[] = [];
		if (speaker.kind) list.push(speaker.kind === 'active' ? texts.powered : texts.passive);
		if (speaker.rms_w)
			list.push(`${speaker.rms_w} W RMS${speaker.rms_each ? ` (${speaker.rms_each} W each)` : ''}`);
		if (speaker.low_hz || speaker.high_hz)
			list.push(
				`${speaker.low_hz ? `${speaker.low_hz} Hz` : '?'} – ${speaker.high_hz ? hz(speaker.high_hz) : '?'}`
			);
		if (speaker.woofer_in) list.push(`${speaker.woofer_in}" woofer`);
		if (speaker.tweeter_in) list.push(`${speaker.tweeter_in}" tweeter`);
		if (speaker.ohms) list.push(`${speaker.ohms} Ω`);
		return list;
	});
	const sites = $derived(
		speaker.sources
			.slice(0, 4)
			.map((url) => url.replace(/^https?:\/\/(www\.)?/, '').split(/[/?#]/)[0] ?? '')
	);
	const FIELDS: readonly SpecField[] = ['low_hz', 'high_hz', 'rms_w', 'woofer_in'];
	const RANGES: Record<SpecField, { min: number; max: number; step: number }> = {
		low_hz: { min: 15, max: 300, step: 1 },
		high_hz: { min: 2000, max: 40000, step: 1 },
		rms_w: { min: 1, max: 5000, step: 1 },
		woofer_in: { min: 1, max: 18, step: 0.1 }
	};
</script>

<div class="one" class:use={inUse}>
	<div class="head">
		<b>{speaker.name}{inUse ? texts.inUse : ''}</b>
		{#if !inUse}<Button
				size="small"
				onclick={() => {
					use(speaker.id);
				}}
			>
				{texts.use}
			</Button>{/if}
		<Button
			size="small"
			aria-pressed={lookup.editing === speaker.id}
			onclick={() => {
				toggleEditing(speaker.id);
			}}
		>
			{texts.edit}
		</Button>
		{#if !speaker.manual}
			<Button
				size="small"
				disabled={lookup.busy}
				onclick={() => void lookUp(speaker.name, speaker)}
			>
				{texts.again}
			</Button>
		{/if}
		<Button
			size="small"
			onclick={() => {
				remove(speaker.id);
			}}
		>
			{texts.remove}
		</Button>
	</div>
	<p class="facts">
		{facts.join(' · ') || texts.noSpecs}
		{#if speaker.confidence}
			· <span title={texts.confidenceWhy}>{texts.confidence(speaker.confidence)}</span>
		{/if}
	</p>
	{#if speaker.notes}<p class="facts">{speaker.notes}</p>{/if}
	<ul class="recs">
		<li>
			<b>{texts.recLow(limits.low)}</b>{texts.recLowSteep}<small>{lowFrom}{texts.recLowWhy}</small>
		</li>
		<li><b>{texts.recColor}</b>{texts.recColorWhich}<small>{texts.recColorWhy}</small></li>
		<li><b>{texts.recMax(limits.bass, limits.treble, limits.warmth)}</b></li>
		<li><b>{texts.recLevel(limits.level)}</b><small>{texts.recLevelWhy}</small></li>
		{#if limits.high}<li>{texts.recHigh(hz(limits.high))}</li>{/if}
		<li>
			<b>{texts.recVolume}</b><small>
				{watts ? texts.recVolumeWatts(watts) : texts.recVolumeNoWatts}{texts.recVolumeEnd}
			</small>
		</li>
	</ul>
	{#if lookup.editing === speaker.id}
		<div class="edit">
			{#each FIELDS as field (field)}
				<label>
					{texts.fields[field]}
					<input
						type="number"
						min={RANGES[field].min}
						max={RANGES[field].max}
						step={RANGES[field].step}
						value={speaker[field] ?? ''}
						onchange={(event) => {
							editSpec(speaker, field, event.currentTarget.value);
						}}
					/>
				</label>
			{/each}
		</div>
	{/if}
	{#if sites.length}
		<p class="src">
			{texts.from}{sites.join(', ')}{speaker.at
				? ` · ${new Date(speaker.at).toLocaleDateString()}`
				: ''}
		</p>
	{/if}
</div>

<style>
	.one {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 10px 12px;
		border: 1px solid var(--line);
		border-radius: 11px;
	}
	.one.use {
		border-color: var(--gold);
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
	}
	.head b {
		flex: 1 1 10rem;
	}
	.facts,
	.src {
		margin: 0;
		font-size: 0.84rem;
		color: var(--dim);
	}
	.recs {
		margin: 0;
		padding-left: 1.1rem;
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 0.86rem;
	}
	.recs small {
		display: block;
		color: var(--dim);
	}
	.edit {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
		gap: 8px;
	}
	.edit label {
		display: flex;
		flex-direction: column;
		gap: 3px;
		font-size: 0.82rem;
		color: var(--dim);
	}
	.edit input {
		padding: 6px 8px;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--card2);
		color: var(--text);
		font: inherit;
	}
</style>
