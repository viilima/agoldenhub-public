<script lang="ts">
	// The Sound card: colour, texture, Randomize / Nudge / Reset, Listen and its volume, the sound's code, the moving line.
	import { Button, Card, SegmentedControl, Slider } from '@agoldenhub/svelte-components';
	import { isKeyOf } from '@agoldenhub/types';
	import { CodeField } from '#lib/components/code/index.js';
	import { listen, setVolume, toggle, Wave } from '#lib/components/listen/index.js';
	import { making } from '#lib/components/file/making.svelte.js';
	import { outside } from '#lib/components/speakers/model.js';
	import { texts as speakerTexts } from '#lib/components/speakers/texts.js';
	import { prefs, sound, speakers } from '#lib/state/index.js';
	import {
		chooseColor,
		change,
		nudgeSound,
		randomizeSound,
		resetSound,
		toggleLock
	} from './actions.js';
	import { colorOf, isGrey, soundName } from './model.js';
	import ParamSlider from './ParamSlider.svelte';
	import { COLORS, type ColorId, GRAINS, type Grain, GREY, SLIDERS } from './presets.js';
	import { texts } from './texts.js';

	const params = $derived(sound.params);
	const name = $derived(soundName(params));
	const limits = $derived(speakers.limits);

	/** a colour that would take a held setting past the speakers' safe line is off */
	function colorBlocked(id: ColorId, tilt: number | null): boolean {
		if (!limits) return false;
		if (id === 'grey')
			return Object.keys(outside({ ...params, ...GREY }, limits)).some(
				(key) => key in GREY && speakers.isHeld(key)
			);
		return speakers.isHeld('tilt') && tilt !== null && tilt > limits.tilt;
	}

	const colorOptions = $derived(
		COLORS.map(({ id, tilt }) => {
			const blocked = colorBlocked(id, tilt);
			return {
				value: id,
				label: texts.colors[id],
				disabled: blocked || making.busy,
				title: blocked && speakers.inUse ? speakerTexts.colorHeld(speakers.inUse.name) : ''
			};
		})
	);
	const grainOptions = GRAINS.map((grain) => ({ value: grain, label: texts.grains[grain] }));
	/** the tilt's hint: by the nearest multiple of 3 dB/oct */
	const hintKey = $derived(String(Math.max(-9, Math.min(6, Math.round(params.tilt / 3) * 3))));
	const colorHint = $derived(
		isGrey(params)
			? texts.greyHint
			: isKeyOf(texts.colorHints, hintKey)
				? texts.colorHints[hintKey]
				: ''
	);
	const showDensity = $derived(params.grain === 'velvet' || params.grain === 'crackle');
	const tiltOutside = $derived(!!limits && 'tilt' in outside(params, limits));

	const lock = (key: 'tilt' | 'grain', label: string) => (event: MouseEvent) => {
		event.preventDefault();
		toggleLock(key, label);
	};
</script>

<Card>
	<h2 class="sec">
		{texts.sound} <span class="what">{name === 'custom' ? texts.custom : texts.colors[name]}</span>
	</h2>
	<SegmentedControl
		label={texts.sliders.tilt.label}
		variant="wide"
		tone={sound.isLocked('tilt') ? 'locked' : tiltOutside ? 'warn' : 'plain'}
		options={colorOptions}
		value={colorOf(params)}
		onselect={(id: ColorId) => {
			chooseColor(id);
		}}
		oncontextmenu={lock('tilt', texts.sliders.tilt.label)}
	/>
	<p class="hint">{colorHint}</p>
	{#each SLIDERS.sound as def (def.key)}
		<ParamSlider {def} />
	{/each}

	<h2 class="sec">{texts.texture}</h2>
	<SegmentedControl
		label={texts.texture}
		variant="wide"
		tone={sound.isLocked('grain') ? 'locked' : 'plain'}
		options={grainOptions.map((o) => ({ ...o, disabled: making.busy }))}
		value={params.grain}
		onselect={(grain: Grain) => {
			change({ grain });
		}}
		oncontextmenu={lock('grain', texts.texture)}
	/>
	<p class="hint">{texts.grainHints[params.grain]}</p>
	{#if showDensity}
		{#each SLIDERS.density as def (def.key)}
			<ParamSlider {def} />
		{/each}
	{/if}

	<div class="row">
		<Button
			title={texts.randomizeWhy}
			disabled={making.busy}
			onclick={() => {
				randomizeSound();
			}}
		>
			{texts.randomize}
		</Button>
		<Button
			title={texts.nudgeWhy}
			disabled={making.busy}
			onclick={() => {
				nudgeSound();
			}}
		>
			{texts.nudge}
		</Button>
		<Button disabled={making.busy} onclick={resetSound}>{texts.reset}</Button>
		<span class="gap"></span>
		<Button variant={listen.playing ? 'stop' : 'plain'} onclick={() => void toggle()}>
			{listen.playing ? texts.stop : texts.listen}
		</Button>
	</div>
	<Slider
		label={texts.volume}
		value={prefs.volume}
		min={0}
		max={100}
		step={1}
		text="{prefs.volume}%"
		oninput={setVolume}
	/>
	<CodeField />
	<Wave />
	<p class="hint">{texts.lockHint}</p>
</Card>
