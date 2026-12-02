<script lang="ts">
	// The Shape card (cuts, bass, middle, treble, steepness) and the Character card (width, room, warmth, lo-fi, loudness).
	import { Card, SegmentedControl } from '@agoldenhub/svelte-components';
	import { making } from '#lib/components/file/making.svelte.js';
	import { outside } from '#lib/components/speakers/model.js';
	import { texts as speakerTexts } from '#lib/components/speakers/texts.js';
	import { sound, speakers } from '#lib/state/index.js';
	import { change, toggleLock } from './actions.js';
	import ParamSlider from './ParamSlider.svelte';
	import { LOW_OFF, SLIDERS, STEEPS } from './presets.js';
	import { texts } from './texts.js';

	const limits = $derived(speakers.limits);
	/** a steepness gentler than safe is off while it is held and the low cut is on */
	const steepOptions = $derived(
		STEEPS.map((steep) => {
			const blocked =
				!!limits && speakers.isHeld('steep') && sound.params.low > LOW_OFF && steep < limits.steep;
			return {
				value: String(steep),
				label: texts.steeps[steep] ?? '',
				disabled: blocked || making.busy,
				title: blocked && speakers.inUse ? speakerTexts.steepHeld(speakers.inUse.name) : ''
			};
		})
	);
	const steepOutside = $derived(!!limits && 'steep' in outside(sound.params, limits));
</script>

<Card>
	<h2 class="sec">{texts.shape}</h2>
	{#each SLIDERS.shape as def (def.key)}
		<ParamSlider {def} />
	{/each}
	<h2 class="sec">{texts.steepness}</h2>
	<SegmentedControl
		label={texts.steepness}
		variant="wide"
		tone={sound.isLocked('steep') ? 'locked' : steepOutside ? 'warn' : 'plain'}
		options={steepOptions}
		value={`${sound.params.steep}`}
		onselect={(picked: string) => {
			const steep = STEEPS.find((s) => String(s) === picked);
			if (steep !== undefined) change({ steep });
		}}
		oncontextmenu={(event: MouseEvent) => {
			event.preventDefault();
			toggleLock('steep', texts.steepness);
		}}
	/>
</Card>

<Card>
	<h2 class="sec">{texts.character}</h2>
	{#each SLIDERS.character as def (def.key)}
		<ParamSlider {def} />
	{/each}
	<p class="hint">{texts.characterHint}</p>
</Card>
