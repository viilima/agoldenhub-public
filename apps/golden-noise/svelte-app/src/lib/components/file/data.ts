// The component-free way in to the file: its presets, and `making` (whether a file is being made), which imports
// nothing, so state/ and the features the file itself uses can import it without a cycle (index.ts is the rest).
export { type Outcome, making } from './making.svelte.js';
export * from './presets.js';
