// Time's up, for every timer on the page: it rings (the alarm sound or the beeps, at the alarm volume, looping) until
// dismissed, the phone buzzes, and with `ff.flash` the whole screen flashes. Several timers can be done at once; the
// sound plays once for all of them.
import { readJson, writeJson } from '@agoldenhub/page';
import { Timer } from '@agoldenhub/types';
import { alarmSounds } from './alarmSounds.svelte.js';
import { volumeLevel } from './model.js';
import { type Alarm, audio, startAlarm } from './player.js';
import { FLASH_KEY, parseFlash, parseVolume, VOLUME_KEY } from './saved.js';
import { TEST_MS } from './sounds.js';

export interface RingRequest {
	/** what is done, shown on the overlay ("Random timer", a timer's name) */
	title: string;
	/** called when the user dismisses it from the overlay (not when the owner releases it) */
	ondismiss?: () => void;
}

interface Ringing extends RingRequest {
	readonly id: number;
}

class TimesUp {
	flash = $state(parseFlash(readJson(FLASH_KEY)));
	/** percent, 5–100 */
	volume = $state(parseVolume(readJson(VOLUME_KEY)));
	/** true while "Test" plays the alarm in Settings */
	testing = $state(false);
	#ringing = $state.raw<readonly Ringing[]>([]);
	#alarm: Alarm | null = null;
	#nextId = 1;
	#testTimer = new Timer();

	/** something is done and waits to be dismissed */
	get ringing(): boolean {
		return this.#ringing.length > 0;
	}

	/** the names of what is done, oldest first */
	get titles(): string[] {
		return this.#ringing.map((each) => each.title);
	}

	/** Rings for one timer. Returns its id, for `release`. */
	ring(request: RingRequest): number {
		const id = this.#nextId++;
		this.#ringing = [...this.#ringing, { ...request, id }];
		if (this.testing) this.#stopSound();
		if (!this.#alarm) {
			this.#alarm = startAlarm(alarmSounds.current(), volumeLevel(this.volume));
			// the sound that just started stays; the next alarm gets the next one
			alarmSounds.advance();
		}
		return id;
	}

	/** The owner stops ringing for one timer (its own Dismiss, a repeat starting): no `ondismiss`. */
	release(id: number): void {
		this.#ringing = this.#ringing.filter((each) => each.id !== id);
		if (!this.#ringing.length) this.#stopSound();
	}

	/** The user dismisses everything that is done (the overlay's button, Esc). */
	dismiss(): void {
		const done = this.#ringing;
		this.#ringing = [];
		this.#stopSound();
		for (const each of done) each.ondismiss?.();
	}

	setFlash(on: boolean): void {
		this.flash = on;
		writeJson(FLASH_KEY, on);
	}

	/** percent; heard at once, even while it rings */
	setVolume(percent: number): void {
		this.volume = parseVolume(percent);
		writeJson(VOLUME_KEY, this.volume);
		this.#alarm?.setLevel(volumeLevel(this.volume));
	}

	/** Settings' "Test": plays the alarm for a few seconds (the next sound stays next); again stops it */
	test(): void {
		if (this.#alarm) {
			if (this.testing) this.#stopSound();
			return;
		}
		audio();
		this.testing = true;
		this.#alarm = startAlarm(alarmSounds.current(), volumeLevel(this.volume));
		this.#testTimer.start(() => {
			if (this.testing) this.#stopSound();
		}, TEST_MS);
	}

	#stopSound(): void {
		this.#testTimer.stop();
		this.testing = false;
		this.#alarm?.stop();
		this.#alarm = null;
	}
}

export const timesUp = new TimesUp();
