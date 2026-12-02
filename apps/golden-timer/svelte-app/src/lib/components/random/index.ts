// The way in to the random timer from outside this folder: its panel, and the timer itself (the coin answers "you won
// your call" through randomTimer.answerCall(); Enter calls randomTimer.toggle(); Settings sets hide, repeat and auto).
export { default as RandomPanel } from './RandomPanel.svelte';
export { type RangePart, randomTimer } from './randomTimer.svelte.js';
export type { Phase } from './model.js';
// the range and the time shown, which the Timers page's "Random" kind shares
export { formatMs, rangeSeconds } from './model.js';
export { QUICK_RANGES } from './presets.js';
