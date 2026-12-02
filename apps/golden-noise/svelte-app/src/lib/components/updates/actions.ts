// Updates: ask the host (it reads GitHub and installs), show what it said on the update line.
import { updates } from '@agoldenhub/page';
import { asBoolean, asString, errorMessage, isKeyOf, isRecord, sleep } from '@agoldenhub/types';
import { call } from '#lib/bridge.js';
import { hostInfo } from '#lib/state/index.js';
import { texts } from './texts.js';
import { checkButton, updateLine } from './updates.svelte.js';

/** a failed check is tried once more after this long (a phone waking up has no network for a moment) */
const RETRY_MS = 1200;

const why = (code: string): string =>
	isKeyOf(texts.errors, code) ? texts.errors[code] : texts.failed(code);

async function ask(): Promise<Record<string, unknown>> {
	try {
		const answer = await call('updateCheck');
		return isRecord(answer) ? answer : {};
	} catch (error) {
		if (errorMessage(error) !== 'network') throw error;
		await sleep(RETRY_MS);
		const answer = await call('updateCheck');
		return isRecord(answer) ? answer : {};
	}
}

/**
 * Check for updates. `pressed`: the user pressed Check for updates, so what it finds is installed when "Install right
 * away" is on (not on opening, nor on Android's pull down: those only check).
 */
export async function check(pressed = true): Promise<string> {
	if (updateLine.busy) return updateLine.message;
	updateLine.busy = true;
	updateLine.message = texts.checking;
	try {
		const answer = await ask();
		if (!asBoolean(answer.available)) {
			updateLine.latest = '';
			updateLine.message = texts.upToDate(asString(answer.current) || hostInfo.version);
			updateLine.outcome = 'upToDate';
		} else {
			updateLine.latest = asString(answer.latest);
			updateLine.message = '';
			updateLine.outcome = 'available';
			if (pressed && updates.installNow) {
				updateLine.busy = false;
				return await install();
			}
		}
	} catch (error) {
		updateLine.message = why(errorMessage(error));
		updateLine.outcome = 'failed';
	} finally {
		updateLine.busy = false;
	}
	return updateLine.message;
}

/** Check for updates from the name bar: the button says it is checking, then how it went, for a moment. */
export async function checkFromButton(): Promise<void> {
	if (updateLine.busy) return;
	checkButton.start();
	await check();
	// a newer version: the button becomes "Update to v…" (or it is already installing)
	if (updateLine.outcome === 'available') checkButton.reset();
	else
		checkButton.finish(
			updateLine.outcome === 'upToDate' ? texts.buttonUpToDate : texts.buttonFailed
		);
}

/** Update to the newer version: the host downloads it, then restarts (desktop) or asks Android to install. */
export async function install(): Promise<string> {
	if (updateLine.busy) return updateLine.message;
	updateLine.busy = true;
	updateLine.message = texts.downloading;
	try {
		await call('updateInstall');
		updateLine.message = hostInfo.platform === 'android' ? texts.androidInstall : texts.restarting;
	} catch (error) {
		updateLine.message = why(errorMessage(error));
	} finally {
		updateLine.busy = false;
	}
	return updateLine.message;
}

/** Force update: reinstall the newest version even when it is this one */
export async function force(): Promise<string> {
	try {
		await ask();
	} catch (error) {
		return why(errorMessage(error));
	}
	return install();
}

/** the host's download progress (window.updateProgress) */
export function downloadProgress(pct: number): void {
	updateLine.message = texts.downloadingPct(Math.round(pct));
}
