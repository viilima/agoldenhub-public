// The numbers the list of copies and saving run on. Data only: the released app's values.
import type { MatchKind } from '#lib/match/index.js';

/** a copy with more than this share of the input's pixels is bigger; under `SMALLER`, smaller; between, the same */
export const BIGGER = 1.02;
export const SMALLER = 0.98;
/** from this many times wider and taller, "×2.3" instead of "+430 %" */
export const TIMES_FROM = 1.95;

/** each kind's tag colour: ok green, gold, or plain */
export const KIND_TONE = {
	same: 'ok',
	mirror: 'ok',
	wider: 'gold',
	edited: '',
	part: ''
} as const satisfies Record<MatchKind, 'ok' | 'gold' | ''>;

/** saving a copy the desktop app couldn't download itself: fetch it (at most 80 MB) */
export const SAVE_GRAB_MAX = 80e6;

/** toasts (ms) */
export const SAVING_MS = 30000;
export const SAVE_FAILED_MS = 7000;
export const SAVED_MS = 5000;
