<script lang="ts">
	// Length and file type, then Create the file with its progress and what came of it.
	import { Button, Card, ProgressBar, SegmentedControl } from '@agoldenhub/svelte-components';
	import { isKeyOf } from '@agoldenhub/types';
	import { hasHost } from '#lib/bridge.js';
	import { soundName } from '#lib/components/sound/model.js';
	import { texts as soundTexts } from '#lib/components/sound/texts.js';
	import { SAFE_BASS_LOW } from '#lib/components/speakers/presets.js';
	import { hostInfo, prefs, sound, speakers } from '#lib/state/index.js';
	import { cancel, make, show } from './actions.js';
	import { making } from './making.svelte.js';
	import { bytesText, hoursText, maxWavHours, sizeOf, tooBig } from './model.js';
	import { FORMATS, type Format, LENGTHS, MAX_HOURS, MIN_HOURS } from './presets.js';
	import { texts } from './texts.js';

	const isPreset = $derived(LENGTHS.some((h) => h === prefs.hours));
	const lengthOptions = $derived(
		LENGTHS.map((h) => ({ value: String(h), label: `${h}${texts.h}`, disabled: making.busy }))
	);
	const formatOptions = $derived(
		FORMATS.map((f) => ({ value: f, label: texts.formats[f], disabled: making.busy }))
	);
	const big = $derived(tooBig(prefs.hours, prefs.format));
	const formatHint = $derived(
		big
			? texts.wavTooBig(maxWavHours())
			: prefs.format === 'wav'
				? texts.wavHint
				: texts.mp3Hint + (prefs.format === 'mp3-192' ? texts.mp3HighHint : '')
	);
	const name = $derived(soundName(sound.params));
	const bassCut = $derived(
		speakers.safeBass && !speakers.inUse && sound.params.low < SAFE_BASS_LOW
	);
	const canMake = hasHost();
	const status = $derived.by(() => {
		const phase = making.phase;
		if (!phase) return '';
		if (phase.name === 'noise') return texts.making;
		if (phase.name === 'mp3') return texts.mp3(phase.pct ?? 0);
		if (phase.name === 'pack') return texts.pack;
		return texts.writing(phase.pct ?? 0);
	});
	const outcome = $derived(making.outcome);
</script>

<Card>
	<h2 class="sec">
		{texts.length}
		<span class="what">
			{hoursText(prefs.hours)}{texts.about}{bytesText(sizeOf(prefs.hours, prefs.format))}
		</span>
	</h2>
	<SegmentedControl
		label={texts.length}
		variant="wide"
		options={lengthOptions}
		value={isPreset ? String(prefs.hours) : null}
		onselect={(h: string) => {
			prefs.setHours(Number(h));
		}}
	/>
	<div class="row">
		<label for="custom-hours">{texts.other}</label>
		<input
			id="custom-hours"
			class="field hours"
			type="number"
			min={MIN_HOURS}
			max={MAX_HOURS}
			step="0.5"
			inputmode="decimal"
			placeholder={texts.hoursPlaceholder}
			disabled={making.busy}
			value={isPreset ? '' : prefs.hours}
			onchange={(event) => {
				const hours = Number(event.currentTarget.value);
				if (hours >= MIN_HOURS) prefs.setHours(hours);
				// show the length in use: clamped, or the old one when this one was ignored
				event.currentTarget.value = isPreset ? '' : String(prefs.hours);
			}}
			onkeydown={(event) => {
				if (event.key === 'Enter') event.currentTarget.blur();
			}}
		/>
		<span>{texts.hours}</span>
	</div>
	<h2 class="sec">{texts.fileType}</h2>
	<SegmentedControl
		label={texts.fileType}
		variant="wide"
		options={formatOptions}
		value={prefs.format}
		onselect={(format: Format) => {
			prefs.setFormat(format);
		}}
	/>
	<p class="hint" class:bad={big}>{formatHint}</p>
</Card>

<Card>
	<Button
		variant="gold"
		size="large"
		disabled={making.busy || big || !canMake}
		onclick={() => void make()}
	>
		{making.busy
			? texts.working
			: texts.create(
					(name === 'custom' ? soundTexts.custom : soundTexts.colors[name]).toLowerCase()
				)}
	</Button>
	{#if !canMake}
		<p class="hint">{texts.noHost}</p>
	{/if}
	{#if making.busy}
		<ProgressBar width="{(making.progress * 100).toFixed(1)}%" size="large" />
		<div class="row">
			<span class="gap" role="status">{status}</span>
			<Button disabled={making.ending} onclick={cancel}>{texts.cancel}</Button>
		</div>
	{/if}
	{#if bassCut}
		<p class="hint">
			{texts.safeBass(SAFE_BASS_LOW, sound.params.low <= 15 ? texts.off : `${sound.params.low} Hz`)}
		</p>
	{/if}
	{#if outcome.kind === 'done'}
		<p class="hint" role="status">
			{texts.done(outcome.path, hoursText(outcome.seconds / 3600), bytesText(outcome.bytes))}
		</p>
		{#if hostInfo.canShow}
			<Button onclick={show}>{texts.show}</Button>
		{/if}
	{:else if outcome.kind === 'stopped'}
		<p class="hint" role="status">{texts.stopped}</p>
	{:else if outcome.kind === 'failed'}
		<p class="hint bad" role="alert">
			{(isKeyOf(texts.errors, outcome.code) ? texts.errors[outcome.code] : texts.failed) +
				texts.nothingSaved}
		</p>
	{/if}
</Card>

<style>
	.hours {
		width: 6rem;
	}
	.bad {
		color: var(--bad);
	}
</style>
