// An aGolden app's own updates, asked of its host (it reads GitHub and installs: `updateCheck`, `updateInstall`), and
// the update line at the top of the window that shows what the last check said. One instance per page. Moved from
// aGoldenNoise's page.
import { updates } from '@agoldenhub/page';
import { asBoolean, asString, errorMessage, isKeyOf, isRecord, sleep } from '@agoldenhub/types';
import { updateLineTexts } from './texts.js';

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

	readonly #o: UpdaterOptions;
	readonly #texts: ReturnType<typeof updateLineTexts>;

	constructor(o: UpdaterOptions) {
		this.#o = o;
		this.#texts = updateLineTexts(o.appName);
	}

	#why(code: string): string {
		const t = this.#texts;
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

	/** Check for updates; installs what it finds when "Install right away" is on (and the user started it). */
	async check(byUser = true): Promise<string> {
		if (this.busy) return this.message;
		this.busy = true;
		this.message = this.#texts.checking;
		try {
			const answer = await this.#ask();
			if (!asBoolean(answer.available)) {
				this.latest = '';
				this.message = this.#texts.upToDate(asString(answer.current) || this.#o.version());
			} else {
				this.latest = asString(answer.latest);
				this.message = '';
				if (byUser && updates.installNow) {
					this.busy = false;
					return await this.install();
				}
			}
		} catch (error) {
			this.message = this.#why(errorMessage(error));
		} finally {
			this.busy = false;
		}
		return this.message;
	}

	/** Update to the newer version: the host downloads it, then restarts (desktop) or asks Android to install. */
	async install(): Promise<string> {
		if (this.busy) return this.message;
		this.busy = true;
		this.message = this.#texts.downloading;
		try {
			await this.#o.call('updateInstall');
			this.message = this.#o.android() ? this.#texts.androidInstall : this.#texts.restarting;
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
		this.message = this.#texts.downloadingPct(Math.round(pct));
	}
}
