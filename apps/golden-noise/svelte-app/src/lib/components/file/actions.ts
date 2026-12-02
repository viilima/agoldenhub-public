// Create the file: ask the host where, make the loop, hand it over, have the host write it as many times as the length
// needs. Cancel stops at the next step and the host deletes what it began.
import { errorMessage } from '@agoldenhub/types';
import { codeOf } from '#lib/components/code/model.js';
import { listen, stop as stopListening } from '#lib/components/listen/index.js';
import { soundName } from '#lib/components/sound/model.js';
import { texts as soundTexts } from '#lib/components/sound/texts.js';
import { xorshift } from '#lib/engine/render.js';
import { heardParams, prefs, sound } from '#lib/state/index.js';
import { buildMp3, buildWav, type Step } from './build.js';
import { saveAppend, saveBegin, saveCancel, saveEnd, saveFlush, saveShow } from './bridge.js';
import { mp3Encoder } from './lame.js';
import { making } from './making.svelte.js';
import { fileName, tooBig, totalFrames } from './model.js';
import { FORMAT_INFO, WAV_HEADER_BYTES } from './presets.js';

/** where each part of the work sits on the progress bar (0…1) */
const MP3_NOISE = 0.25;
const MP3_ENCODE = 0.6;
const WAV_NOISE = 0.7;
const WRITE_FROM = 0.85;

class Stopped extends Error {}

/** read through a call: Cancel sets it while make() waits */
const stopRequested = (): boolean => making.stopAsked;

const breathe = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** the host's "Writing the file… N %" (window.saveProgress) */
export function writingProgress(pct: number): void {
	if (!making.busy) return;
	making.phase = { name: 'writing', pct: Math.round(pct) };
	making.progress = WRITE_FROM + ((1 - WRITE_FROM) * Math.max(0, Math.min(100, pct))) / 100;
}

/** the name of the sound in the file name: its colour, or the code of a custom sound */
export function soundLabel(): string {
	const name = soundName(sound.params);
	return name === 'custom' ? codeOf(sound.params) : soundTexts.colors[name];
}

export async function make(): Promise<void> {
	if (making.busy || tooBig(prefs.hours, prefs.format)) return;
	const format = FORMAT_INFO[prefs.format];
	making.busy = true;
	making.stopAsked = false;
	making.outcome = { kind: 'none' };
	making.progress = 0;
	let opened = false;
	try {
		const begun = await saveBegin(fileName(soundLabel(), prefs.hours, prefs.format), format.mime);
		if (begun.cancelled) return;
		opened = true;
		if (listen.playing) stopListening();
		const wav = format.ext === 'wav';
		const step: Step = async (phase, fraction) => {
			if (making.stopAsked) throw new Stopped();
			making.phase =
				phase === 'mp3' ? { name: 'mp3', pct: Math.round(100 * fraction) } : { name: phase };
			making.progress =
				phase === 'noise'
					? fraction * (wav ? WAV_NOISE : MP3_NOISE)
					: phase === 'mp3'
						? MP3_NOISE + MP3_ENCODE * fraction
						: WAV_NOISE;
			await breathe();
		};
		const params = heardParams();
		const frames = totalFrames(prefs.hours);
		const rnd = xorshift(Date.now());
		const made = wav
			? await buildWav(params, frames, rnd, step)
			: await buildMp3(params, frames, await mp3Encoder(format.kbps), rnd, step);
		if (stopRequested()) throw new Stopped();
		writingProgress(0);
		if (made.head) {
			await saveAppend(made.head);
			await saveFlush(1);
		}
		await saveAppend(made.block);
		await saveFlush(made.loops);
		making.ending = true;
		const path = await saveEnd();
		opened = false;
		making.progress = 1;
		making.outcome = {
			kind: 'done',
			path: path || begun.path,
			seconds: made.seconds,
			bytes: (made.head ? WAV_HEADER_BYTES : 0) + made.block.length * made.loops
		};
	} catch (error) {
		// Cancel has told the host already; otherwise the half-written file is deleted here
		if (opened && !stopRequested()) await saveCancel();
		const stopped =
			error instanceof Stopped || making.stopAsked || errorMessage(error) === 'stopped';
		making.outcome = stopped ? { kind: 'stopped' } : { kind: 'failed', code: errorMessage(error) };
	} finally {
		making.busy = false;
		making.ending = false;
		making.phase = null;
		making.progress = 0;
	}
}

export function cancel(): void {
	if (!making.busy || making.ending || making.stopAsked) return;
	making.stopAsked = true;
	void saveCancel();
}

export function show(): void {
	void saveShow().catch(() => undefined);
}
