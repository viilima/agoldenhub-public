// An aGolden app's own updates, asked of its host (it reads GitHub and installs: `updateCheck`, `updateInstall`), the
// update line at the top of the window that shows what the last check said, and the name bar's Check for updates
// button. One instance per page. Moved from aGoldenNoise's page.
import { isFrench, updates } from '@agoldenhub/page';
import { CheckButtonState, updatesTexts } from '@agoldenhub/svelte-components';
import { asBoolean, asString, errorMessage, isKeyOf, isRecord, sleep } from '@agoldenhub/types';
import { updateLineTexts } from './texts.js';

/** how the last check ended */
export type CheckOutcome = 'upToDate' | 'available' | 'failed';

/** a failed check is tried once more after this long (a phone waking up has no network for a moment) */
export const RETRY_MS = 1200;

export interface UpdaterOptions {
	/** the app's name, in its own words ("Allow installs from aGoldenNoise") */
	appName: string;
	/** the page's call transport (hostBridge from @agoldenhub/page) */
	call: (name: string) => Promise<unknown>;
	/** the version the host said at start ('' in a plain browser) */
	version: () => string;
	/** true on Android (its installer asks once more) */
	android: () => boolean;
}

export class Updater {
	busy = $state(false);
	message = $state('');
	/** the newer version found, or '' */
	latest = $state('');
	/** how the last check ended ('' before any) */
	outcome = $state<CheckOutcome | ''>('');
	/** the name bar's Check for updates: its words while it checks, then how it went for a moment */
	readonly checkButton: CheckButtonState;
	/** this app's update words (pull down, the footer, the errors) */
	readonly texts: ReturnType<typeof updateLineTexts>;

	readonly #o: UpdaterOptions;

	constructor(o: UpdaterOptions) {
		this.#o = o;
		this.texts = updateLineTexts(o.appName);
		this.checkButton = new CheckButtonState({
			idle: updatesTexts(isFrench).check,
			busy: this.texts.buttonBusy
		});
	}

	#why(code: string): string {
		const t = this.texts;
		return isKeyOf(t.errors, code) ? t.errors[code] : t.failed(code);
	}

	async #ask(): Promise<Record<string, unknown>> {
		try {
			const answer = await this.#o.call('updateCheck');
			return isRecord(answer) ? answer : {};
		} catch (error) {
			if (errorMessage(error) !== 'network') throw error;
			await sleep(RETRY_MS);
			const answer = await this.#o.call('updateCheck');
			return isRecord(answer) ? answer : {};
		}
	}

	/**
	 * Check for updates. `pressed`: the user pressed Check for updates, so what it finds is installed when "Install
	 * right away" is on (not on opening, nor on Android's pull down: those only check).
	 */
	async check(pressed = true): Promise<string> {
		if (this.busy) return this.message;
		this.busy = true;
		this.message = this.texts.checking;
		try {
			const answer = await this.#ask();
			if (!asBoolean(answer.available)) {
				this.latest = '';
				this.message = this.texts.upToDate(asString(answer.current) || this.#o.version());
				this.outcome = 'upToDate';
			} else {
				this.latest = asString(answer.latest);
				this.message = '';
				this.outcome = 'available';
				if (pressed && updates.installNow) {
					this.busy = false;
					return await this.install();
				}
			}
		} catch (error) {
			this.message = this.#why(errorMessage(error));
			this.outcome = 'failed';
		} finally {
			this.busy = false;
		}
		return this.message;
	}

	/** Check for updates from the name bar: the button says it is checking, then how it went, for a moment. */
	async checkFromButton(): Promise<void> {
		if (this.busy) return;
		this.checkButton.start();
		await this.check();
		// a newer version: the button becomes "Update to v…" (or it is already installing)
		if (this.outcome === 'available') this.checkButton.reset();
		else
			this.checkButton.finish(
				this.outcome === 'upToDate' ? this.texts.buttonUpToDate : this.texts.buttonFailed
			);
	}

	/** Update to the newer version: the host downloads it, then restarts (desktop) or asks Android to install. */
	async install(): Promise<string> {
		if (this.busy) return this.message;
		this.busy = true;
		this.message = this.texts.downloading;
		try {
			await this.#o.call('updateInstall');
			this.message = this.#o.android() ? this.texts.androidInstall : this.texts.restarting;
		} catch (error) {
			this.message = this.#why(errorMessage(error));
		} finally {
			this.busy = false;
		}
		return this.message;
	}

	/** Force update: reinstall the newest version even when it is this one */
	async force(): Promise<string> {
		try {
			await this.#ask();
		} catch (error) {
			return this.#why(errorMessage(error));
		}
		return this.install();
	}

	/** the host's download progress (window.updateProgress) */
	downloadProgress(pct: number): void {
		this.message = this.texts.downloadingPct(Math.round(pct));
	}
}
