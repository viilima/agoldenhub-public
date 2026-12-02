// The way in to the coin and dice feature from outside this folder.
export { default as CoinPanel } from './CoinPanel.svelte';
export { default as CoinHistory } from './CoinHistory.svelte';
export type { CallWonOutcome } from './coin.svelte.js';
export { flipOrRoll, spaceKey } from './actions.js';
