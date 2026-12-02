// The flip sound, through Web Audio: the built-in coin (coin-flip.mp3, CC0: SOUND-LICENSE.txt) or the user's own file.
// If a sound can't be decoded, a short synthesized coin ping plays instead. Nothing starts on import.
import defaultSound from '#lib/assets/coin-flip.mp3';

let context: AudioContext | null | undefined;
/** the decoded sound, and the URL it came from (a changed sound decodes again) */
let decoded: { url: string; buffer: Promise<AudioBuffer | null> } | null = null;
let noise: AudioBuffer | null = null;

/** the page's audio context, made on first use and woken if the browser suspended it; null without Web Audio */
export function audio(): AudioContext | null {
	if (context === undefined) {
		try {
			context = typeof AudioContext === 'function' ? new AudioContext() : null;
		} catch {
			context = null;
		}
	}
	if (context?.state === 'suspended') void context.resume().catch(() => undefined);
	return context;
}

async function bytesOf(url: string): Promise<ArrayBuffer> {
	const comma = url.indexOf(',');
	if (url.startsWith('data:') && url.slice(0, comma).endsWith(';base64')) {
		const text = atob(url.slice(comma + 1));
		const bytes = new Uint8Array(text.length);
		for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
		return bytes.buffer;
	}
	// the dev server serves the built-in sound as a file; the built page has it inlined as a data URL
	return (await fetch(url)).arrayBuffer();
}

/** the sound to play: the user's (a data URL) or the built-in one */
const soundUrl = (custom: string): string => custom || defaultSound;

/** starts decoding the flip sound, so the first flip plays without waiting; a failed decode is tried again later */
export function loadSound(custom: string): Promise<AudioBuffer | null> | null {
	const c = audio();
	if (!c) return null;
	const url = soundUrl(custom);
	if (decoded?.url !== url) {
		const entry = {
			url,
			buffer: bytesOf(url)
				.then((bytes) => c.decodeAudioData(bytes))
				.catch(() => {
					if (decoded === entry) decoded = null;
					return null;
				})
		};
		decoded = entry;
	}
	return decoded.buffer;
}

/** plays the flip sound once; `custom` is the user's sound (a data URL) or '' for the built-in one */
export function playFlipSound(custom: string): void {
	const c = audio();
	if (!c) return;
	void loadSound(custom)?.then((buffer) => {
		if (!buffer) {
			builtinCoin(c);
			return;
		}
		const source = c.createBufferSource();
		source.buffer = buffer;
		source.connect(c.destination);
		source.start();
	});
}

/** a short burst of fading noise: the clink at the start of each ping */
function noiseBuffer(c: AudioContext): AudioBuffer {
	if (!noise) {
		noise = c.createBuffer(1, Math.floor(c.sampleRate * 0.04), c.sampleRate);
		const data = noise.getChannelData(0);
		for (let i = 0; i < data.length; i++)
			data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
	}
	return noise;
}

/** overtones of a ringing coin: frequency ratio and loudness */
const PARTIALS = [
	[1, 1],
	[1.51, 0.55],
	[2.63, 0.4],
	[3.9, 0.25]
] as const;
/** the bounces after the first ping: delay (s), loudness, length (s) */
const BOUNCES = [
	[1.5, 0.28, 0.45],
	[1.66, 0.16, 0.3],
	[1.77, 0.09, 0.2]
] as const;

function ping(
	c: AudioContext,
	out: AudioNode,
	at: number,
	base: number,
	volume: number,
	decay: number
): void {
	PARTIALS.forEach(([ratio, loudness], i) => {
		const oscillator = c.createOscillator();
		const gain = c.createGain();
		oscillator.frequency.value = base * ratio;
		gain.gain.setValueAtTime(0, at);
		gain.gain.linearRampToValueAtTime(volume * loudness, at + 0.002);
		gain.gain.exponentialRampToValueAtTime(0.0001, at + decay / (1 + i * 0.5));
		oscillator.connect(gain).connect(out);
		oscillator.start(at);
		oscillator.stop(at + decay + 0.05);
	});
	const source = c.createBufferSource();
	const highpass = c.createBiquadFilter();
	const gain = c.createGain();
	source.buffer = noiseBuffer(c);
	highpass.type = 'highpass';
	highpass.frequency.value = 2500;
	gain.gain.value = volume;
	source.connect(highpass).connect(gain).connect(out);
	source.start(at);
}

/** the synthesized coin: one ping, then three bounces */
export function builtinCoin(c: AudioContext): void {
	const out = c.createGain();
	out.gain.value = 0.5;
	out.connect(c.destination);
	const start = c.currentTime + 0.01;
	const base = 2700 + Math.random() * 200;
	ping(c, out, start, base, 0.2, 0.8);
	for (const [delay, volume, decay] of BOUNCES) ping(c, out, start + delay, base, volume, decay);
}

/** reads a picked file as a data URL */
export function readAsDataUrl(file: Blob): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => {
			if (typeof reader.result === 'string') resolve(reader.result);
			else reject(new Error('not a data URL'));
		};
		reader.onerror = () => {
			reject(reader.error ?? new Error('unreadable'));
		};
		reader.readAsDataURL(file);
	});
}
