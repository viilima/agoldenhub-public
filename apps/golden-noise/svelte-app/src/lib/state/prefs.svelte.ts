// The file's length and type, and the preview volume. Saved in `agn.s` as `hours`, `fmt`, `vol`.
import { asNumber } from '@agoldenhub/types';
import {
	DEFAULT_FORMAT,
	DEFAULT_HOURS,
	FORMATS,
	type Format,
	MAX_HOURS,
	MIN_HOURS
} from '#lib/components/file/presets.js';
import { store, stored } from './stored.js';

export const DEFAULT_VOLUME = 50;

const clamp = (value: number, min: number, max: number): number =>
	Math.min(max, Math.max(min, value));

class Prefs {
	hours = $state(DEFAULT_HOURS);
	format = $state<Format>(DEFAULT_FORMAT);
	/** preview volume, 0…100 */
	volume = $state(DEFAULT_VOLUME);

	load(): void {
		const saved = stored();
		this.hours = clamp(asNumber(saved.hours, DEFAULT_HOURS), MIN_HOURS, MAX_HOURS);
		this.format = FORMATS.find((f) => f === saved.fmt) ?? DEFAULT_FORMAT;
		this.volume = clamp(asNumber(saved.vol, DEFAULT_VOLUME), 0, 100);
	}

	/** hours, to the hundredth, kept between the shortest and the longest */
	setHours(hours: number): void {
		this.hours = Math.round(clamp(hours, MIN_HOURS, MAX_HOURS) * 100) / 100;
		store({ hours: this.hours });
	}

	setFormat(format: Format): void {
		this.format = format;
		store({ fmt: format });
	}

	setVolume(volume: number): void {
		this.volume = clamp(Math.round(volume), 0, 100);
		store({ vol: this.volume });
	}
}

export const prefs = new Prefs();
