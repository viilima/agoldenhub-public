// Stand-ins for what jsdom lacks: Web Audio, the vibrator, a playing <audio>.
import { vi } from 'vitest';

export interface FakeTone {
	type: string;
	freq: number;
	level: number;
}

class Param {
	value = 0;
	last = 0;
	setValueAtTime(): void {}
	linearRampToValueAtTime(value: number): void {
		this.last = value;
	}
	exponentialRampToValueAtTime(): void {}
}

/** installs a fake AudioContext; returns the tones it played */
export function fakeAudio(): FakeTone[] {
	const tones: FakeTone[] = [];
	class FakeContext {
		state = 'running';
		currentTime = 0;
		destination = {};
		resume(): Promise<void> {
			return Promise.resolve();
		}
		createOscillator() {
			const tone = { type: '', frequency: new Param(), gain: new Param() };
			return {
				set type(value: string) {
					tone.type = value;
				},
				frequency: tone.frequency,
				connect: (gain: { gain: Param }) => {
					tone.gain = gain.gain;
					return gain;
				},
				start: () => {
					tones.push({
						type: tone.type,
						freq: tone.frequency.value,
						get level() {
							return tone.gain.last;
						}
					});
				},
				stop: () => undefined
			};
		}
		createGain() {
			return { gain: new Param(), connect: (to: unknown) => to };
		}
	}
	vi.stubGlobal('AudioContext', FakeContext);
	return tones;
}

/** installs navigator.vibrate; returns its mock */
export function fakeVibrate() {
	const vibrate = vi.fn(() => true);
	Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
	return vibrate;
}

export function removeVibrate(): void {
	Reflect.deleteProperty(navigator, 'vibrate');
}

/** <audio> that plays (or refuses to); returns the play and pause mocks */
export function fakeMedia(refuse = false) {
	const play = vi
		.spyOn(HTMLMediaElement.prototype, 'play')
		.mockImplementation(() =>
			refuse ? Promise.reject(new Error('NotAllowedError')) : Promise.resolve()
		);
	const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
	/** the <audio> elements play was called on */
	const players = (): HTMLMediaElement[] =>
		play.mock.contexts.filter((each) => each instanceof HTMLMediaElement);
	return { play, pause, players };
}
