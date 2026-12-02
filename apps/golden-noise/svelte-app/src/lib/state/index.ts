// The way in to the page's shared state. Files in this folder import each other directly.
import { heard as heardFrom } from '#lib/components/speakers/data.js';
import type { SoundParams } from '#lib/components/sound/data.js';
import { prefs } from './prefs.svelte.js';
import { sound } from './sound.svelte.js';
import { speakers } from './speakers.svelte.js';
import { flush } from './stored.js';

export { isFrench } from './language.js';
export { hostInfo, type Platform } from './host.svelte.js';
export { hubBar } from './hubBar.js';
export { updater } from './updater.js';
export { DEFAULT_VOLUME, prefs } from './prefs.svelte.js';
export { sound } from './sound.svelte.js';
export { speakers } from './speakers.svelte.js';
export { flush, store, stored, STORED_KEY } from './stored.js';
export { type Tab, tabs, toast } from './ui.svelte.js';

/** Everything saved in `agn.s`, once, before the first render. */
export function loadSaved(): void {
	sound.load();
	prefs.load();
	speakers.load();
}

/** What is heard and written: the sound, with the bass cut when "Keep the bass safe" asks (reactive). */
export const heardParams = (): SoundParams =>
	heardFrom(sound.params, speakers.safeBass, speakers.inUse !== null);

/** Saves what is waiting (the page is being hidden or closed). */
export const saveNow = flush;
