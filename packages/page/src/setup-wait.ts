// The first-run start setup's wait: until the setup is up, the app's screen stays hidden (the `agsu-wait` class on
// <html>, styled by @agoldenhub/svelte-components/page.css), so the page doesn't show before the setup covers it. The
// app says where "done" is kept (its localStorage key).
import { write } from './storage.js';

const WAIT_CLASS = 'agsu-wait';

/** has this device been through the start setup? (yes when that can't be known, so it never comes back forever) */
export function isSetupDone(doneKey: string): boolean {
	try {
		return localStorage.getItem(doneKey) === '1';
	} catch {
		return true;
	}
}

export function markSetupDone(doneKey: string): void {
	write(doneKey, '1');
}

/** The first open keeps the app's screen hidden until the setup is up. */
export function veil(on: boolean): void {
	document.documentElement.classList.toggle(WAIT_CLASS, on);
}

/** First paint (called by each page's boot module): the screen waits when the start setup is going to open. */
export function paintSetupWait(doneKey: string): void {
	if (!isSetupDone(doneKey)) veil(true);
}
