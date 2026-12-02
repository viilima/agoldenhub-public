// How a setting's value reads next to its slider ("120 Hz", "+3 dB", "Off"). Pure; the words come from texts.ts.
import { HIGH_OFF, LOW_OFF, type NumberKey } from './presets.js';
import { texts } from './texts.js';

/** 120 Hz, 1.5 kHz, 12 kHz */
export const hz = (f: number): string =>
	f >= 1000 ? `${(f / 1000).toFixed(f >= 10000 ? 0 : 1)} kHz` : `${Math.round(f)} Hz`;

/** +3 dB, −4.5 dB, 0 dB */
export const db = (v: number): string =>
	`${v > 0 ? '+' : ''}${v.toFixed(1).replace(/\.0$/, '')} dB`;

const percentOr = (word: string) => (v: number) => (v === 0 ? word : `${v}%`);

const FORMATS: Record<NumberKey, (v: number) => string> = {
	tilt: (v) => `${v > 0 ? '+' : ''}${v}${texts.perOctave}`,
	density: (v) => `${Math.round(v)}${texts.perSecond}`,
	low: (v) => (v <= LOW_OFF ? texts.off : hz(v)),
	high: (v) => (v >= HIGH_OFF ? texts.off : hz(v)),
	bass: db,
	mid: db,
	midF: hz,
	midQ: (v) => `${v < 0.8 ? texts.wide : v > 3 ? texts.narrow : texts.medium} ${v.toFixed(1)}`,
	treble: db,
	width: percentOr(texts.mono),
	space: percentOr(texts.off),
	warmth: percentOr(texts.off),
	bits: (v) => (v >= 16 ? texts.full : `${v}${texts.bit}`),
	hold: (v) => (v <= 1 ? texts.full : `÷${v}`),
	level: (v) => `${v}%`
};

export const formatValue = (key: NumberKey, value: number): string => FORMATS[key](value);
