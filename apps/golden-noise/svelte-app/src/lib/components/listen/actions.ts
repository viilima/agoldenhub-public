// The Listen button, and keeping the preview in step with the sound and the volume.
import { gainOf } from '#lib/engine/preview.js';
import { heardParams, prefs } from '#lib/state/index.js';
import { listen } from './listen.svelte.js';

export async function play(): Promise<void> {
	listen.playing = true;
	try {
		await listen.preview.play(heardParams(), gainOf(prefs.volume));
	} catch {
		// no audio on this device (or it refused): back to "Listen"
		listen.playing = false;
		listen.preview.stop();
	}
}

export function stop(): void {
	listen.playing = false;
	listen.preview.stop();
}

export async function toggle(): Promise<void> {
	if (listen.playing) stop();
	else await play();
}

/** the sound changed */
export function soundChanged(): void {
	listen.preview.changed(heardParams());
}

/** the volume slider moved */
export function setVolume(volume: number): void {
	prefs.setVolume(volume);
	listen.preview.volume(gainOf(prefs.volume));
}
