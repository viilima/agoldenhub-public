// What shows over the page: the toast, the "Checking for updates" screen, the administrator question, the update log.
import { Timer } from '@agoldenhub/types';
import { type AppEntry } from '#lib/contract/index.js';

/** the "Apps: ..." line of the check screen: an optional bold start, then the rest */
export interface AppsLine {
	bold: string;
	rest: string;
}

/** the "Run it as administrator?" question */
interface AdminQuestion {
	name: string;
	can: string[];
	respond: (yes: boolean) => void;
}

class Toast {
	message = $state('');
	shown = $state(false);
	closable = $state(false);
	#timer = new Timer();

	show(message: string, ms?: number, closable?: boolean): void {
		// while the check screen covers the page, messages go on it
		if (checkScreen.open) {
			checkScreen.note = message;
			return;
		}
		this.closable = !!closable;
		this.message = message;
		this.shown = true;
		this.#timer.start(() => (this.shown = false), ms || 3500);
	}

	close(): void {
		this.#timer.stop();
		this.shown = false;
		this.closable = false;
	}
}

class CheckScreen {
	open = $state(false);
	done = $state(false);
	title = $state('Checking for updates…');
	/** null: the line is empty */
	appsLine = $state.raw<AppsLine | null>(null);
	note = $state('');
	barShown = $state(false);
	barWidth = $state<string | null>(null);
	/** set while "Update all" / "Later" are offered */
	respond = $state.raw<((updateAll: boolean) => void) | null>(null);

	show(): void {
		this.open = true;
		this.done = false;
		this.title = 'Checking for updates…';
		this.appsLine = { bold: '', rest: 'asking GitHub…' };
		this.note = '';
		this.barShown = false;
	}

	hide(): void {
		this.open = false;
	}

	progress(pct: number): void {
		this.barShown = true;
		this.barWidth = `${Math.max(3, pct)}%`;
	}

	/** resolves true for "Update all" */
	offerUpdate(): Promise<boolean> {
		return new Promise((resolve) => {
			this.respond = (updateAll) => {
				this.respond = null;
				resolve(updateAll);
			};
		});
	}
}

class Overlays {
	adminQuestion = $state.raw<AdminQuestion | null>(null);
	/** the update log while it's open */
	updateLog = $state<{ text: string } | null>(null);

	/** resolves true for "Turn it on"; ✕, Esc, Cancel or a click outside -> false */
	askAdmin(app: AppEntry): Promise<boolean> {
		return new Promise((resolve) => {
			this.adminQuestion = {
				name: app.name,
				can: app.adminCan,
				respond: (yes) => {
					this.adminQuestion = null;
					resolve(yes);
				}
			};
		});
	}
}

export const toastState = new Toast();
/** The "Check for updates" button in the name bar: its words while it works, and the result that fades away. */
class CheckButton {
	label = $state('Check for updates');
	busy = $state(false);
	faded = $state(false);
	#fade = new Timer();
	#reset = new Timer();

	start(): void {
		this.#fade.stop();
		this.#reset.stop();
		this.busy = true;
		this.faded = false;
		this.label = 'Checking for updates…';
	}

	/** shows how it went for a moment, then fades back to the usual words */
	finish(result: string): void {
		this.busy = false;
		this.label = result;
		this.#fade.start(() => {
			this.faded = true;
			this.#reset.start(() => {
				this.label = 'Check for updates';
				this.faded = false;
			}, 300);
		}, 2500);
	}
}

export const checkScreen = new CheckScreen();
export const checkButton = new CheckButton();
export const overlays = new Overlays();

export const toast = (message: string, ms?: number, closable?: boolean): void => {
	toastState.show(message, ms, closable);
};
