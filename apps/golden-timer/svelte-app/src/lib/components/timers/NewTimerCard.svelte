<script lang="ts">
	// "New timer": a kind (a set break, a random length in the random timer's own range, any length), a category, a
	// note (when Settings shows notes), Start timer, Save as preset, and the presets to start with one tap.
	import { Button, Card } from '@agoldenhub/svelte-components';
	import { categories, logPrefs } from '#lib/state/index.js';
	import { QUICK_RANGES, type RangePart, randomTimer } from '#lib/components/random/index.js';
	import { shortLength } from './model.js';
	import PresetChips from './PresetChips.svelte';
	import { FIXED_KINDS, type Kind, LABEL_MAX, NOTE_MAX, QUICK_LENGTHS } from './presets.js';
	import { texts } from './texts.js';
	import { type LengthPart, timers } from './timers.svelte.js';

	const kinds: readonly { id: Kind; name: string; hint: string }[] = [
		...FIXED_KINDS.map((k) => ({ id: k.id, name: k.label, hint: shortLength(k.dur) })),
		{ id: 'random', name: texts.random, hint: texts.inRange },
		{ id: 'custom', name: texts.custom, hint: texts.anyTime }
	];

	const rangeFields = [
		{
			label: texts.shortest,
			minutes: { part: 'minM', label: texts.shortestMinutes },
			seconds: { part: 'minS', label: texts.shortestSeconds }
		},
		{
			label: texts.longest,
			minutes: { part: 'maxM', label: texts.longestMinutes },
			seconds: { part: 'maxS', label: texts.longestSeconds }
		}
	] as const satisfies readonly {
		label: string;
		minutes: { part: RangePart; label: string };
		seconds: { part: RangePart; label: string };
	}[];

	const lengthFields = [
		{ part: 'tH', label: texts.hours, unit: texts.hoursUnit, max: 24 },
		{ part: 'tM', label: texts.minutes, unit: texts.minutesUnit, max: 59 },
		{ part: 'tS', label: texts.seconds, unit: texts.secondsUnit, max: 59 }
	] as const satisfies readonly { part: LengthPart; label: string; unit: string; max: number }[];

	function changeRange(part: RangePart, event: Event & { currentTarget: HTMLInputElement }): void {
		randomTimer.setPart(part, Number(event.currentTarget.value));
		// the tidied value, even when it is the same as before
		event.currentTarget.value = String(randomTimer.range[part]);
	}

	function changeLength(
		part: LengthPart,
		event: Event & { currentTarget: HTMLInputElement }
	): void {
		timers.setLength(part, event.currentTarget.value);
		event.currentTarget.value = timers.form[part];
	}
</script>

<Card aria-labelledby="timers-new-title">
	<h2 id="timers-new-title">{texts.newTitle}</h2>
	<div class="form">
		<div class="field">
			<span class="label" id="timers-kind-label">{texts.name}</span>
			<div class="kinds" role="radiogroup" aria-labelledby="timers-kind-label">
				{#each kinds as kind (kind.id)}
					<label>
						<input
							type="radio"
							name="timers-kind"
							value={kind.id}
							checked={timers.form.kind === kind.id}
							onchange={() => {
								timers.setKind(kind.id);
							}}
						/>
						<span>{kind.name} <small>{kind.hint}</small></span>
					</label>
				{/each}
			</div>
		</div>

		{#if timers.form.kind === 'random'}
			<div class="fields">
				{#each rangeFields as field (field.minutes.part)}
					<div class="field">
						<label class="label" for="timers-{field.minutes.part}">{field.label}</label>
						<div class="inputs">
							<input
								id="timers-{field.minutes.part}"
								type="number"
								min="0"
								inputmode="numeric"
								aria-label={field.minutes.label}
								value={randomTimer.range[field.minutes.part]}
								onchange={(event) => {
									changeRange(field.minutes.part, event);
								}}
							/>
							<span class="unit">{texts.minutesUnit}</span>
							<input
								type="number"
								min="0"
								max="59"
								inputmode="numeric"
								aria-label={field.seconds.label}
								value={randomTimer.range[field.seconds.part]}
								onchange={(event) => {
									changeRange(field.seconds.part, event);
								}}
							/>
							<span class="unit">{texts.secondsUnit}</span>
						</div>
					</div>
				{/each}
			</div>
			<div class="quick" role="group" aria-label={texts.quickRanges}>
				{#each QUICK_RANGES as quick, index (quick.from)}
					<Button
						size="small"
						onclick={() => {
							randomTimer.setQuick(quick);
						}}
					>
						{texts.quickRangeNames[index]}
					</Button>
				{/each}
			</div>
			<p class="muted small hint">{texts.rangeHint}</p>
		{:else if timers.form.kind === 'custom'}
			<div class="field">
				<label class="label" for="timers-label">{texts.customName}</label>
				<input
					id="timers-label"
					type="text"
					maxlength={LABEL_MAX}
					placeholder={texts.customPlaceholder}
					bind:value={timers.label}
				/>
			</div>
			<div class="field">
				<span class="label">{texts.length}</span>
				<div class="inputs">
					{#each lengthFields as field (field.part)}
						<input
							type="number"
							min="0"
							max={field.max}
							inputmode="numeric"
							aria-label={field.label}
							value={timers.form[field.part]}
							onchange={(event) => {
								changeLength(field.part, event);
							}}
						/>
						<span class="unit">{field.unit}</span>
					{/each}
				</div>
			</div>
			<div class="quick" role="group" aria-label={texts.quickLengths}>
				{#each QUICK_LENGTHS as seconds, index (seconds)}
					<Button
						size="small"
						onclick={() => {
							timers.setQuickLength(seconds);
						}}
					>
						{texts.quickLengthNames[index]}
					</Button>
				{/each}
			</div>
		{/if}

		<div class="field">
			<label class="label" for="timers-cat">{texts.category}</label>
			<select
				id="timers-cat"
				value={timers.category}
				onchange={(event) => {
					timers.setCategory(event.currentTarget.value);
				}}
			>
				{#each categories.list as category (category.id)}
					<option value={category.id}>{category.name}</option>
				{/each}
			</select>
		</div>

		{#if logPrefs.notes}
			<div class="field">
				<label class="label" for="timers-notes">{texts.note}</label>
				<textarea
					id="timers-notes"
					rows="2"
					maxlength={NOTE_MAX}
					placeholder={texts.notePlaceholder}
					bind:value={timers.notes}></textarea>
			</div>
		{/if}

		<p class="bad small err" aria-live="polite">{timers.error ? texts.errors[timers.error] : ''}</p>
		<div class="row">
			<Button
				variant="gold"
				onclick={() => {
					timers.startForm();
				}}
			>
				{texts.start}
			</Button>
			{#if timers.form.kind !== 'random'}
				<Button
					onclick={() => {
						timers.savePreset();
					}}
				>
					{texts.savePreset}
				</Button>
			{/if}
		</div>

		<PresetChips />
	</div>
</Card>

<style>
	h2 {
		font-size: 17px;
		margin: 0 0 12px;
	}
	.form {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
	}
	.kinds {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(96px, 1fr));
		gap: 8px;
	}
	.kinds label {
		cursor: pointer;
		min-width: 0;
		position: relative;
	}
	.kinds input {
		position: absolute;
		opacity: 0;
		width: 1px;
		height: 1px;
	}
	.kinds span {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		padding: 10px 6px;
		border: 1px solid var(--line);
		border-radius: 10px;
		font-weight: 700;
		font-size: 14px;
		background: var(--card2);
		text-align: center;
	}
	.kinds small {
		font-family: ui-monospace, monospace;
		font-size: 12px;
		font-weight: 500;
		color: var(--muted);
	}
	.kinds input:checked + span {
		background: var(--gold);
		border-color: var(--gold);
		color: var(--ink);
	}
	.kinds input:checked + span small {
		color: var(--ink);
	}
	.kinds input:focus-visible + span {
		outline: 2px solid var(--gold);
		outline-offset: 2px;
	}
	.fields {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
		gap: 12px;
	}
	.inputs {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	input,
	select,
	textarea {
		font: inherit;
		padding: 7px 8px;
		border-radius: 8px;
		border: 1px solid var(--line);
		background: var(--card2);
		color: var(--text);
		min-width: 0;
	}
	input[type='number'] {
		width: 100%;
		max-width: 80px;
		min-width: 3.4em;
		text-align: center;
	}
	textarea {
		resize: vertical;
	}
	.unit {
		color: var(--muted);
		font-size: 14px;
	}
	.quick,
	.row {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
	}
	.hint,
	.err {
		margin: 0;
	}
	.err:empty {
		display: none;
	}
</style>
