// History: a sound is kept once it has stayed the same for a moment; picking one loads it exactly.
import { Timer } from '@agoldenhub/types';
import { change } from '#lib/components/sound/actions.js';
import { soundName } from '#lib/components/sound/model.js';
import { texts as soundTexts } from '#lib/components/sound/texts.js';
import { making } from '#lib/components/file/making.svelte.js';
import { sound, toast } from '#lib/state/index.js';
import { history } from './history.svelte.js';
import { SETTLE_MS } from './presets.js';
import { texts } from './texts.js';

const settle = new Timer();

/** the sound changed: keep it if it stays like this */
export function soundChanged(now: () => number = Date.now): void {
	settle.start(() => {
		const name = soundName(sound.params);
		history.keep(
			sound.params,
			name === 'custom' ? soundTexts.custom : soundTexts.colors[name],
			now()
		);
	}, SETTLE_MS);
}

/** loads an entry's sound exactly (locks don't apply); the loudness in the file stays as it is (entries don't keep it) */
export function load(id: string): void {
	const entry = history.list.find((e) => e.id === id);
	if (!entry || making.busy) return;
	change(entry.p);
	history.loaded(sound.params);
}

export function remove(id: string): void {
	history.remove(id);
	toast.show(texts.deleted);
}

export function clearOthers(): void {
	const removed = history.clearOthers();
	if (removed) toast.show(texts.cleared(removed));
}
