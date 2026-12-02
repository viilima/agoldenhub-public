// The way in to the page's shared state. Files in this folder import each other directly.
export { isFrench } from '@agoldenhub/page';
export { hostInfo, type Platform } from './host.svelte.js';
export { store, stored, STORED_PREFIX } from './stored.js';
export { type Tab, tabs, toast } from './ui.svelte.js';
