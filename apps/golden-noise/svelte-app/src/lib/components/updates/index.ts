// The way in to updates: the shared Updater (@agoldenhub/page-parts) with this app's names.
import { updater } from './updater.js';

export { default as UpdateLine } from './UpdateLine.svelte';
export { default as UpdatesSettings } from './UpdatesSettings.svelte';
export { default as VersionFooter } from './VersionFooter.svelte';
export { updater } from './updater.js';
/** this app's update words (pull down to check, the footer) */
export const updateTexts = updater.texts;
export const check = (pressed = true): Promise<string> => updater.check(pressed);
export const checkFromButton = (): Promise<void> => updater.checkFromButton();
export const install = (): Promise<string> => updater.install();
export const force = (): Promise<string> => updater.force();
export const downloadProgress = (pct: number): void => {
	updater.downloadProgress(pct);
};
