// The words of the sound's settings (@agoldenhub/i18n messages `noise_sound_*`), read once when the page loads.
import { m } from '@agoldenhub/i18n';
import type { ColorId, Grain, NumberKey } from './presets.js';

/** a colour's tilt rounded to the nearest multiple of 3 dB/oct, which has a hint */
export type ColorHintKey = '-9' | '-6' | '-3' | '0' | '3' | '6';

interface SliderWords {
	readonly label: string;
	readonly hint: string;
}

export const texts = {
	sound: m.noise_sound_sound(),
	texture: m.noise_sound_texture(),
	shape: m.noise_sound_shape(),
	steepness: m.noise_sound_steepness(),
	character: m.noise_sound_character(),
	characterHint: m.noise_sound_characterHint(),
	custom: m.noise_sound_custom(),
	colors: {
		deep: m.noise_sound_colors_deep(),
		brown: m.noise_sound_colors_brown(),
		pink: m.noise_sound_colors_pink(),
		grey: m.noise_sound_colors_grey(),
		white: m.noise_sound_colors_white(),
		blue: m.noise_sound_colors_blue(),
		violet: m.noise_sound_colors_violet()
	} satisfies Record<ColorId, string>,
	/** by the nearest multiple of 3 dB/oct */
	colorHints: {
		'-9': m.noise_sound_colorHints_m9(),
		'-6': m.noise_sound_colorHints_m6(),
		'-3': m.noise_sound_colorHints_m3(),
		'0': m.noise_sound_colorHints_0(),
		'3': m.noise_sound_colorHints_3(),
		'6': m.noise_sound_colorHints_6()
	} satisfies Record<ColorHintKey, string>,
	greyHint: m.noise_sound_greyHint(),
	grains: {
		smooth: m.noise_sound_grains_smooth(),
		flat: m.noise_sound_grains_flat(),
		velvet: m.noise_sound_grains_velvet(),
		crackle: m.noise_sound_grains_crackle()
	} satisfies Record<Grain, string>,
	grainHints: {
		smooth: m.noise_sound_grainHints_smooth(),
		flat: m.noise_sound_grainHints_flat(),
		velvet: m.noise_sound_grainHints_velvet(),
		crackle: m.noise_sound_grainHints_crackle()
	} satisfies Record<Grain, string>,
	steeps: [m.noise_sound_steeps_0(), m.noise_sound_steeps_1(), m.noise_sound_steeps_2()],
	sliders: {
		tilt: {
			label: m.noise_sound_sliders_tilt_label(),
			hint: m.noise_sound_sliders_tilt_hint()
		},
		density: {
			label: m.noise_sound_sliders_density_label(),
			hint: ''
		},
		low: {
			label: m.noise_sound_sliders_low_label(),
			hint: m.noise_sound_sliders_low_hint()
		},
		high: {
			label: m.noise_sound_sliders_high_label(),
			hint: m.noise_sound_sliders_high_hint()
		},
		bass: {
			label: m.noise_sound_sliders_bass_label(),
			hint: ''
		},
		mid: {
			label: m.noise_sound_sliders_mid_label(),
			hint: ''
		},
		midF: {
			label: m.noise_sound_sliders_midF_label(),
			hint: ''
		},
		midQ: {
			label: m.noise_sound_sliders_midQ_label(),
			hint: ''
		},
		treble: {
			label: m.noise_sound_sliders_treble_label(),
			hint: ''
		},
		width: {
			label: m.noise_sound_sliders_width_label(),
			hint: ''
		},
		space: {
			label: m.noise_sound_sliders_space_label(),
			hint: ''
		},
		warmth: {
			label: m.noise_sound_sliders_warmth_label(),
			hint: ''
		},
		bits: {
			label: m.noise_sound_sliders_bits_label(),
			hint: ''
		},
		hold: {
			label: m.noise_sound_sliders_hold_label(),
			hint: ''
		},
		level: {
			label: m.noise_sound_sliders_level_label(),
			hint: ''
		}
	} satisfies Record<NumberKey, SliderWords>,
	/** slider value words */
	off: m.noise_sound_off(),
	mono: m.noise_sound_mono(),
	full: m.noise_sound_full(),
	wide: m.noise_sound_wide(),
	medium: m.noise_sound_medium(),
	narrow: m.noise_sound_narrow(),
	perOctave: m.noise_sound_perOctave(),
	perSecond: m.noise_sound_perSecond(),
	bit: m.noise_sound_bit(),
	randomize: m.noise_sound_randomize(),
	randomizeWhy: m.noise_sound_randomizeWhy(),
	nudge: m.noise_sound_nudge(),
	nudgeWhy: m.noise_sound_nudgeWhy(),
	reset: m.noise_sound_reset(),
	lockHint: m.noise_sound_lockHint(),
	locked: m.noise_sound_locked(),
	unlocked: m.noise_sound_unlocked(),
	allLocked: m.noise_sound_allLocked(),
	madeSafe: m.noise_sound_madeSafe(),
	listen: m.noise_sound_listen(),
	stop: m.noise_sound_stop(),
	volume: m.noise_sound_volume()
};
