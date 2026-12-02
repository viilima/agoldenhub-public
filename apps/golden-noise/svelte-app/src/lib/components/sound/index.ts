// The way in to the sound's settings.
export {
	change,
	chooseColor,
	holdToSpeakers,
	makeSafe,
	nudgeSound,
	randomizeSound,
	resetSound,
	toggleLock
} from './actions.js';
export { soundName } from './model.js';
export { default as ShapeCard } from './ShapeCard.svelte';
export { default as SoundCard } from './SoundCard.svelte';
export { texts as soundTexts } from './texts.js';
