<script lang="ts">
	// One setting's slider: its value, its lock (right-click / long-press), and with speakers in use the safe line, red
	// when outside it.
	import { Slider } from '@agoldenhub/svelte-components';
	import { outside } from '#lib/components/speakers/model.js';
	import { LIMITED_KEYS } from '#lib/components/speakers/presets.js';
	import { texts as speakerTexts } from '#lib/components/speakers/texts.js';
	import { making } from '#lib/components/file/making.svelte.js';
	import { sound, speakers } from '#lib/state/index.js';
	import { change, toggleLock } from './actions.js';
	import { formatValue } from './format.js';
	import { fromPosition, toPosition } from './model.js';
	import type { SliderDef } from './presets.js';
	import { texts } from './texts.js';

	let { def }: { def: SliderDef } = $props();

	const words = $derived(texts.sliders[def.key]);
	const value = $derived(sound.params[def.key]);
	const lo = $derived(def.log ? 0 : def.min);
	const hi = $derived(def.log ? 1000 : def.max);
	const limited = $derived(LIMITED_KEYS.find((k) => k === def.key));
	const limit = $derived(limited && speakers.limits ? speakers.limits[limited] : null);
	const isHeld = $derived(speakers.isHeld(def.key));
	const isOutside = $derived(
		!!speakers.limits && def.key in outside(sound.params, speakers.limits)
	);
	const hint = $derived(
		limit !== null && speakers.inUse
			? `${words.hint ? `${words.hint}\n` : ''}${speakerTexts.safeFor(
					speakers.inUse.name,
					formatValue(def.key, limit),
					def.key === 'low',
					isHeld
				)}`
			: words.hint
	);
</script>

<Slider
	label={words.label}
	value={toPosition(def, value)}
	min={lo}
	max={hi}
	step={def.log ? 1 : def.step}
	text={formatValue(def.key, value)}
	{hint}
	disabled={making.busy}
	tone={sound.isLocked(def.key) ? 'locked' : isOutside ? 'warn' : 'plain'}
	mark={limit === null
		? null
		: {
				at: (toPosition(def, limit) - lo) / (hi - lo),
				beyond: def.key === 'low' ? 'min' : 'max',
				solid: isHeld
			}}
	oninput={(position: number) => {
		change({ [def.key]: fromPosition(def, position) });
	}}
	oncontextmenu={(event: MouseEvent) => {
		event.preventDefault();
		toggleLock(def.key, words.label);
	}}
/>
