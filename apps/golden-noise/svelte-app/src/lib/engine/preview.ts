// What you hear in the app: 12 seconds made with every setting, played round and round by the audio system itself (it
// never stutters). Changing a setting makes a new 12 seconds and fades over to it. Nothing starts until play().
import type { SoundParams } from '#lib/components/sound/presets.js';
import { render, xorshift } from './render.js';

/** seconds in the preview's loop */
const LOOP_SECONDS = 12;
/** how fast the volume follows (time constant, s) */
const FADE = 0.12;
/** how fast a new loop fades in over the old one */
const SWAP = 0.08;
const SWAP_DONE_MS = 700;
/** a burst of setting changes (a slider being dragged) makes one new loop */
const REBUILD_DELAY_MS = 220;
/** the audio system is put to sleep this long after Stop */
const SUSPEND_MS = 900;

// The parts of Web Audio the preview uses: the real AudioContext has them, and so can a plain object in tests.
export interface AudioParamLike {
	value: number;
	cancelScheduledValues(time: number): unknown;
	setTargetAtTime(value: number, time: number, constant: number): unknown;
}
export interface AudioNodeLike {
	connect(to: AudioNodeLike): AudioNodeLike;
	disconnect(): void;
}
export interface GainLike extends AudioNodeLike {
	readonly gain: AudioParamLike;
}
export interface AnalyserLike extends AudioNodeLike {
	fftSize: number;
	getFloatTimeDomainData(into: Float32Array<ArrayBuffer>): void;
}
export interface BufferLike {
	copyToChannel(from: Float32Array<ArrayBuffer>, channel: number): void;
}
export interface SourceLike extends AudioNodeLike {
	buffer: BufferLike | null;
	loop: boolean;
	start(when: number, offset: number): void;
	stop(): void;
}
export interface AudioContextLike {
	readonly sampleRate: number;
	readonly currentTime: number;
	readonly destination: AudioNodeLike;
	createGain(): GainLike;
	createAnalyser(): AnalyserLike;
	createBuffer(channels: number, length: number, sampleRate: number): BufferLike;
	createBufferSource(): SourceLike;
	resume(): Promise<void>;
	suspend(): Promise<void>;
}

const breathe = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

export class Preview {
	#make: () => AudioContextLike;
	#ctx: AudioContextLike | null = null;
	#out: GainLike | null = null;
	#source: SourceLike | null = null;
	#sourceGain: GainLike | null = null;
	#job = 0;
	#playing = false;
	#rebuild: ReturnType<typeof setTimeout> | undefined;
	#sleep: ReturnType<typeof setTimeout> | undefined;
	/** what the waveform reads while playing */
	analyser: AnalyserLike | null = null;

	constructor(make: () => AudioContextLike = () => new AudioContext({ latencyHint: 'playback' })) {
		this.#make = make;
	}

	get playing(): boolean {
		return this.#playing;
	}

	#init(): AudioContextLike {
		if (this.#ctx) return this.#ctx;
		const ctx = this.#make();
		this.#out = ctx.createGain();
		this.#out.gain.value = 0;
		this.analyser = ctx.createAnalyser();
		this.analyser.fftSize = 2048;
		this.#out.connect(ctx.destination);
		this.#out.connect(this.analyser);
		this.#ctx = ctx;
		return ctx;
	}

	#level(value: number): void {
		if (!this.#ctx || !this.#out) return;
		const now = this.#ctx.currentTime;
		this.#out.gain.cancelScheduledValues(now);
		this.#out.gain.setTargetAtTime(value, now, FADE);
	}

	async #build(params: SoundParams): Promise<void> {
		const ctx = this.#ctx;
		if (!ctx || !this.#out) return;
		const job = ++this.#job;
		const sr = ctx.sampleRate;
		const [left, right] = await render(
			params,
			sr * LOOP_SECONDS,
			sr,
			xorshift(Date.now()),
			breathe
		);
		if (job !== this.#job || !this.#playing) return;
		const buffer = ctx.createBuffer(2, left.length, sr);
		buffer.copyToChannel(left, 0);
		buffer.copyToChannel(right, 1);
		const now = ctx.currentTime;
		const old = this.#source;
		const oldGain = this.#sourceGain;
		if (old && oldGain) {
			oldGain.gain.setTargetAtTime(0, now, SWAP);
			setTimeout(() => {
				try {
					old.stop();
					old.disconnect();
					oldGain.disconnect();
				} catch {}
			}, SWAP_DONE_MS);
		}
		const source = ctx.createBufferSource();
		source.buffer = buffer;
		source.loop = true;
		const gain = ctx.createGain();
		gain.gain.value = 0;
		gain.gain.setTargetAtTime(1, now, SWAP);
		source.connect(gain).connect(this.#out);
		// a random place in the loop, so two Listens don't start the same
		source.start(0, Math.random() * (LOOP_SECONDS / 2));
		this.#source = source;
		this.#sourceGain = gain;
	}

	/** starts playing these settings at this volume (0…1) */
	async play(params: SoundParams, volume: number): Promise<void> {
		this.#playing = true;
		clearTimeout(this.#sleep);
		const ctx = this.#init();
		await ctx.resume();
		// stopped while the audio system woke: don't turn the old loop back up or make a new one (the getter, as
		// TypeScript would take #playing for the true set above)
		if (!this.playing) return;
		this.#level(volume);
		await this.#build(params);
	}

	stop(): void {
		this.#playing = false;
		this.#job++;
		this.#level(0);
		clearTimeout(this.#rebuild);
		clearTimeout(this.#sleep);
		this.#sleep = setTimeout(() => {
			if (!this.#playing) void this.#ctx?.suspend();
		}, SUSPEND_MS);
	}

	/** the volume changed */
	volume(volume: number): void {
		if (this.#playing) this.#level(volume);
	}

	/** the sound changed: a new loop soon */
	changed(params: SoundParams): void {
		if (!this.#playing) return;
		clearTimeout(this.#rebuild);
		this.#rebuild = setTimeout(() => void this.#build(params), REBUILD_DELAY_MS);
	}
}

/** the preview volume slider (0…100) as a gain: squared, so it feels even */
export const gainOf = (volume: number): number => (volume / 100) ** 2;
