// The machine side of time's up: Web Audio beeps, a looping sound file, the phone's buzz. Nothing here throws: a
// device without sound or without a vibrator just stays quiet.
import { BEEPS, LIT_TONE, LOOP_MS, type Tone, VIBRATE_PATTERN } from './sounds.js';

let context: AudioContext | undefined;

/** the one audio context, made on first use (browsers allow it only after the user pressed something) */
export function audio(): AudioContext | undefined {
	if (!context) {
		try {
			context = new AudioContext();
		} catch {
			return undefined;
		}
	}
	if (context.state === 'suspended') context.resume().catch(() => undefined);
	return context;
}

/** one synthesized tone; `scale` multiplies its level (the alarm volume) */
export function tone(sound: Tone, scale = 1): void {
	const ctx = audio();
	if (!ctx) return;
	try {
		const oscillator = ctx.createOscillator();
		const gain = ctx.createGain();
		const start = ctx.currentTime + sound.at;
		oscillator.type = sound.wave;
		oscillator.frequency.value = sound.freq;
		gain.gain.setValueAtTime(0, start);
		gain.gain.linearRampToValueAtTime(sound.level * scale, start + 0.01);
		gain.gain.exponentialRampToValueAtTime(0.0001, start + sound.seconds);
		oscillator.connect(gain).connect(ctx.destination);
		oscillator.start(start);
		oscillator.stop(start + sound.seconds + 0.05);
	} catch {}
}

/** the short click when a timer starts */
export function lit(): void {
	tone(LIT_TONE);
}

export function vibrate(pattern: number | readonly number[]): void {
	try {
		if ('vibrate' in navigator)
			navigator.vibrate(typeof pattern === 'number' ? pattern : [...pattern]);
	} catch {}
}

export interface Alarm {
	stop(): void;
	/** a new volume (0–1), heard at once */
	setLevel(level: number): void;
}

/**
 * Rings until stopped: the sound file (a data: URL) looped, or the built-in beeps when there is none or it can't play.
 * The phone buzzes either way.
 */
export function startAlarm(sound: string | null, level: number): Alarm {
	let volume = level;
	let loop: ReturnType<typeof setInterval> | undefined;
	let player: HTMLAudioElement | null = null;
	let stopped = false;
	const buzz = (): void => {
		vibrate(VIBRATE_PATTERN);
	};
	const beep = (): void => {
		buzz();
		for (const each of BEEPS) tone(each, volume);
	};
	const beepLoop = (): void => {
		clearInterval(loop);
		beep();
		loop = setInterval(beep, LOOP_MS);
	};

	if (sound) {
		try {
			player = new Audio(sound);
			player.loop = true;
			player.volume = volume;
			const playing: unknown = player.play();
			if (playing instanceof Promise)
				playing.catch(() => {
					if (stopped) return;
					player = null;
					beepLoop();
				});
			buzz();
			loop = setInterval(buzz, LOOP_MS);
		} catch {
			player = null;
			beepLoop();
		}
	} else beepLoop();

	return {
		stop() {
			stopped = true;
			clearInterval(loop);
			try {
				player?.pause();
			} catch {}
			player = null;
			vibrate(0);
		},
		setLevel(next) {
			volume = next;
			if (player) player.volume = next;
		}
	};
}
