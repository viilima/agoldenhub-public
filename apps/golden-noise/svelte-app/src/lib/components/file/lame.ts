// The MP3 encoder (lamejs, LGPL): a file of its own next to index.html (vite.config.mjs puts it there), loaded the
// first time an MP3 is made. Loading it again gives the one already there.
import type { Mp3Encoder } from './build.js';
import { SAMPLE_RATE } from './presets.js';

export const LAME_FILE = './lamejs.js';

let loading: Promise<NonNullable<Window['lamejs']>> | null = null;

function load(): Promise<NonNullable<Window['lamejs']>> {
	const ready = window.lamejs;
	if (ready) return Promise.resolve(ready);
	return new Promise((resolve, reject) => {
		const script = document.createElement('script');
		script.src = LAME_FILE;
		script.onload = () => {
			if (window.lamejs) resolve(window.lamejs);
			else reject(new Error('mp3'));
		};
		script.onerror = () => {
			script.remove();
			reject(new Error('mp3'));
		};
		document.head.append(script);
	});
}

/** A stereo MP3 encoder at this bit rate. Fails with "mp3" when the encoder can't be loaded. */
export async function mp3Encoder(kbps: number): Promise<Mp3Encoder> {
	loading ??= load().catch((error: unknown) => {
		loading = null;
		throw error;
	});
	const lame = await loading;
	return new lame.Mp3Encoder(2, SAMPLE_RATE, kbps);
}
