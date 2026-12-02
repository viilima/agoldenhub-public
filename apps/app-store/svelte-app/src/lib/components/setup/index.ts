// The way in to this folder from outside it. Files inside it import each other directly.
export { canOpen, firstRun } from './firstRun.svelte.js';
export { setupTexts as texts } from '@agoldenhub/page-parts';
export { veil, walkthrough } from './walkthrough.svelte.js';
