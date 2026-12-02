// What the sound's controls do: change the settings (through the state), keep held settings at the speakers' safe line,
// and say so in the toast. Nothing changes while the file is being made.
import { outside, held } from '#lib/components/speakers/model.js';
import { making } from '#lib/components/file/making.svelte.js';
import { sound, speakers, toast } from '#lib/state/index.js';
import type { Random } from '#lib/engine/render.js';
import { applyFree, colorChange, nudge, randomize, resetValues } from './model.js';
import type { ColorId, ParamKey, SoundParams } from './presets.js';
import { texts } from './texts.js';

/** settings held at the speakers' safe line never go past it */
export function holdToSpeakers(): void {
	if (!speakers.limits) return;
	const back = held(sound.params, speakers.limits, speakers.holds);
	if (back) sound.set(back);
}

/** these settings exactly (a slider, a code, a history entry): locks don't apply */
export function change(changes: Partial<SoundParams>): void {
	if (making.busy) return;
	sound.set(changes);
	holdToSpeakers();
}

export function chooseColor(id: ColorId): void {
	change(colorChange(sound.params, id));
}

/** new values for the free settings (Randomize, Nudge, Reset), kept safe when Settings asks */
function free(next: Partial<SoundParams>): void {
	if (making.busy) return;
	const limits = speakers.keepSafe ? speakers.limits : null;
	const fix = limits ? (p: SoundParams) => outside(p, limits) : undefined;
	sound.set(applyFree(sound.params, next, sound.locks, fix));
	holdToSpeakers();
}

export function randomizeSound(rnd: Random = Math.random): void {
	free(randomize(rnd));
}

export function nudgeSound(rnd: Random = Math.random): void {
	const next = nudge(sound.params, sound.locks, rnd);
	if (next) free(next);
	else toast.show(texts.allLocked);
}

export function resetSound(): void {
	free(resetValues());
}

/** right-click / long-press: lock or unlock a setting */
export function toggleLock(key: ParamKey, label: string): void {
	sound.toggleLock(key);
	toast.show(label + (sound.isLocked(key) ? texts.locked : texts.unlocked));
}

/** "Make it safe": everything outside the speakers' safe range brought inside */
export function makeSafe(): void {
	if (!speakers.limits || making.busy) return;
	change(outside(sound.params, speakers.limits));
	toast.show(texts.madeSafe);
}
