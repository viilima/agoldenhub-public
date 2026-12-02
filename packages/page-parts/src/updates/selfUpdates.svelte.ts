// Updates: ask the host (it reads GitHub and installs), show what it said on the update line. One instance per page:
// the line's state (what the last check said, and a newer version waiting) and what changes it.
import { isFrench, updates } from '@agoldenhub/page';
import { asBoolean, asString, errorMessage, isKeyOf, isRecord, sleep } from '@agoldenhub/types';
import { type UpdateTexts, updateTexts } from './texts.js';

/** a failed check is tried once more after this long (a phone waking up has no network for a moment) */
const RETRY_MS = 1200;

/** what the host said about itself: its version, and its system ('android', 'web' in a plain browser, …) */
export interface UpdateHost {
	version: string;
	platform: string;
}

export interface SelfUpdatesOptions {
	/** the product name, as written: 'aGoldenNoise' (the update line's title, the Android permission sentence) */
	appName: string;
	/** the page's host call (`updateCheck`, `updateInstall`) */
	call: (name: string) => Promise<unknown>;
	/** the host's version and system, read when needed (reactive when it reads $state) */
	host: () => UpdateHost;
}

export class SelfUpdates {
	busy = $state(false);
	message = $state('');
	/** the newer version found, or '' */
	latest = $state('');

	readonly appName: string;
	readonly texts: UpdateTexts;
	#call: (name: string) => Promise<unknown>;
	#host: () => UpdateHost;

	constructor({ appName, call, host }: SelfUpdatesOptions) {
		this.appName = appName;
		this.texts = updateTexts(appName, isFrench);
		this.#call = call;
		this.#host = host;
	}

	/** the host's version and system */
	get host(): UpdateHost {
		return this.#host();
	}

	#why(code: string): string {
		return isKeyOf(this.texts.errors, code) ? this.texts.errors[code] : this.texts.failed(code);
	}

	async #ask(): Promise<Record<string, unknown>> {
		try {
			const answer = await this.#call('updateCheck');
			return isRecord(answer) ? answer : {};
		} catch (error) {
			if (errorMessage(error) !== 'network') throw error;
			await sleep(RETRY_MS);
			const answer = await this.#call('updateCheck');
			return isRecord(answer) ? answer : {};
		}
	}

	/** Check for updates; installs what it finds when "Install right away" is on (and the user started it). */
	async check(byUser = true): Promise<string> {
		if (this.busy) return this.message;
		this.busy = true;
		this.message = this.texts.checking;
		try {
			const answer = await this.#ask();
			if (!asBoolean(answer.available)) {
				this.latest = '';
				this.message = this.texts.upToDate(asString(answer.current) || this.host.version);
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
		this.message = this.texts.downloading;
		try {
			await this.#call('updateInstall');
			this.message =
				this.host.platform === 'android' ? this.texts.androidInstall : this.texts.restarting;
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

	/** the host's download progress (the page puts this on window.updateProgress) */
	downloadProgress(pct: number): void {
		this.message = this.texts.downloadingPct(Math.round(pct));
	}
}
