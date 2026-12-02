// The way in to the page's shared state. Files in this folder import each other directly.
export { isFrench } from '@agoldenhub/page';
export { hostInfo } from './host.svelte.js';
export { hubBar } from './hubBar.js';
export { TABS, type Tab, tabs, toast } from './ui.svelte.js';
