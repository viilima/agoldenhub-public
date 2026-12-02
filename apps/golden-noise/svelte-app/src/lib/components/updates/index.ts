// The way in to updates: the shared Updater (@agoldenhub/page-parts) with this app's names.
import { updater } from './updater.js';

export { default as UpdateLine } from './UpdateLine.svelte';
export { default as UpdatesSettings } from './UpdatesSettings.svelte';
export { updater } from './updater.js';
export const check = (byUser = true): Promise<string> => updater.check(byUser);
export const install = (): Promise<string> => updater.install();
export const force = (): Promise<string> => updater.force();
export const downloadProgress = (pct: number): void => {
	updater.downloadProgress(pct);
};
