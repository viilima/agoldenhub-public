// The hub bar's state: shown or not (`ag-hubbar`: "1" / "0", off until turned on, as in every aGolden app), and which
// of the other apps it shows. One instance per page.
import { isFrench, read, write } from '@agoldenhub/page';
import { BAR_APPS, type BarApp } from './apps.js';

export const BAR_KEY = 'ag-hubbar';
/** how long each app shows (ms) */
export const ROLL_MS = 6000;

/** the apps the bar goes through: every one but `me` (the app it is in, by name) */
export const otherApps = (me: string): readonly BarApp[] =>
	BAR_APPS.filter((app) => !me.toLowerCase().startsWith(app.name.toLowerCase()));

/** the one line about an app, in the page's language */
export const appLine = (app: BarApp): string => (isFrench ? app.fr : app.en);

export class HubBar {
	shown = $state(read(BAR_KEY) === '1');
	apps: readonly BarApp[];
	at = $state(0);

	/** @param me the app the bar is in (left out); `random` picks where it starts */
	constructor(me: string, random: () => number = Math.random) {
		this.apps = otherApps(me);
		this.at = Math.floor(random() * this.apps.length);
	}

	/** the app it shows now (none when there is no other app) */
	get current(): BarApp | undefined {
		return this.apps[this.at % Math.max(1, this.apps.length)];
	}

	setShown(on: boolean): void {
		this.shown = on;
		write(BAR_KEY, on ? '1' : '0');
	}

	/** the next app */
	next(): void {
		if (this.apps.length) this.at = (this.at + 1) % this.apps.length;
	}

	/** goes through the apps every ROLL_MS while the page shows; returns what stops it */
	start(): () => void {
		const timer = setInterval(() => {
			if (!document.hidden) this.next();
		}, ROLL_MS);
		return () => {
			clearInterval(timer);
		};
	}
}
