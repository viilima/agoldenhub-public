// Installing, "Update all", checking for updates, and the log of what they did.
import { checkButton, checkScreen, hub, overlays, toast, updates } from '#lib/state/index.js';
import type { AppsLine } from '#lib/state/hub-overlays.svelte.js';
import { asString, errorMessage, prop, sleep } from '@agoldenhub/types';
import { type AppEntry, type InstallResult } from '#lib/contract/index.js';
import { writeJson } from '@agoldenhub/page';
import { pressButton, loadStatus } from './actions.js';
import { call, callRecord } from '#lib/bridge.js';

/** installs or updates one app. `partOfUpdateAll`: part of "Update all", which says what happened itself. */
export async function install(key: string, partOfUpdateAll?: boolean): Promise<InstallResult> {
	hub.installing[key] = true;
	let result: InstallResult;
	try {
		const answer = await callRecord('install', { key, all: !!partOfUpdateAll });
		const note = asString(answer.note);
		result = {
			ok: answer.ok !== false,
			skipped: !!answer.skipped,
			note
		};
		if (note && !partOfUpdateAll) toast(note, 6000);
	} catch (e) {
		result = { ok: false, note: errorMessage(e) };
		if (!partOfUpdateAll) toast(errorMessage(e), 7000);
	}
	delete hub.installing[key];
	delete hub.progress[key];
	await loadStatus();
	return result;
}

// "Update all": one app at a time, each finished (installed or failed) before the next starts. aGoldenHub goes last,
// because updating it restarts it, which would cut off whatever was still going. A failed one gets a second try.
let updatingAll = false;
export async function updateAll(): Promise<void> {
	if (updatingAll) return;
	updatingAll = true;
	const wanted = [...hub.updatable];
	const others = wanted.filter((app) => app.key !== 'hub'),
		ownApp = wanted.find((app) => app.key === 'hub');
	const done: string[] = [],
		skipped: string[] = [],
		failed: { app: AppEntry; note: string }[] = [];
	try {
		for (let pass = 0; pass < 2; pass++) {
			const list = pass === 0 ? others : failed.splice(0).map((failure) => failure.app);
			for (const [i, app] of list.entries()) {
				toast(
					`${
						(pass ? 'Trying again: ' : 'Updating ') +
						app.name +
						(list.length > 1 ? ` (${i + 1} of ${list.length})` : '')
					}…`,
					600000
				);
				const result = await install(app.key, true);
				if (result.skipped) skipped.push(`${app.name} (${result.note})`);
				else if (result.ok) done.push(app.name);
				else failed.push({ app, note: result.note });
			}
			if (!failed.length) break;
		}
		const parts = [];
		if (done.length) parts.push(`Updated: ${done.join(', ')}.`);
		if (skipped.length) parts.push(`Not now: ${skipped.join('; ')}`);
		if (failed.length)
			parts.push(
				`Didn't update: ${failed
					.map((failure) => `${failure.app.name} (${failure.note})`)
					.join('; ')}`
			);
		if (ownApp) parts.push('aGoldenHub updates last and restarts now.');
		const summary = parts.join(' ') || 'Nothing to update.';
		try {
			await call('updateLog', { note: summary });
		} catch {}
		if (ownApp) writeJson('hub.lastAll', { at: Date.now(), text: summary });
		toast(summary, ownApp ? 8000 : 15000);
		if (ownApp) {
			await sleep(2500);
			await install('hub', true);
		}
	} finally {
		updatingAll = false;
	}
}

/** the "Update all" button above the list */
export async function updateAllFromBar(): Promise<void> {
	const release = pressButton('all');
	try {
		await updateAll();
	} catch (err) {
		toast(errorMessage(err), 6000);
	} finally {
		release();
	}
}

const appsGitHubMissed = (): AppEntry[] =>
	hub.apps.filter((app) => app.latestError && /reach GitHub|answered 5/.test(app.latestError));

/** the "Apps: ..." line of the check screen */
function appsLine(unchecked: AppEntry[], found: AppEntry[]): AppsLine {
	if (hub.error !== null) return { bold: '', rest: "couldn't be checked" };
	if (unchecked.length)
		return {
			bold: '',
			rest:
				unchecked.length === hub.apps.filter((app) => !app.selfUpdates).length
					? "couldn't reach GitHub (check your connection)"
					: `couldn't check ${unchecked.map((app) => app.name).join(', ')}`
		};
	if (found.length)
		return {
			bold: `${found.length} update${found.length > 1 ? 's' : ''} found`,
			rest: `: ${found.map((app) => app.name).join(', ')}`
		};
	return { bold: '', rest: 'up to date' };
}

let checking = false;
export async function checkAll(): Promise<void> {
	if (checking) return;
	checking = true;
	checkScreen.show();
	let updateNow = false; // updating now?
	try {
		await loadStatus({ askGitHub: true });
		let unchecked = appsGitHubMissed();
		if (unchecked.length || hub.error !== null) {
			await sleep(1200);
			await loadStatus({ askGitHub: true });
			unchecked = appsGitHubMissed();
		}
		const found = [...hub.updatable],
			count = found.length;
		checkScreen.appsLine = appsLine(unchecked, found);
		if (count) {
			// "Install right away when I press Check for updates" (Settings → Updates) on: they're installed here and now, and the
			// screen stays until the last one is done. Off: shown, and nothing is downloaded until you press Update all.
			updateNow = updates.installNow;
			if (!updateNow) {
				checkScreen.title = count > 1 ? `${count} updates found` : '1 update found';
				updateNow = await checkScreen.offerUpdate();
			}
			if (updateNow) {
				checkScreen.title = `Updating ${count > 1 ? `${count} apps` : (found[0]?.name ?? 'the app')}…`;
				await updateAll();
				const left = hub.updatable.length;
				checkScreen.barShown = false;
				checkScreen.title = left ? "Some updates didn't go through" : 'Everything is updated';
			} else checkScreen.title = 'Later: nothing was downloaded';
		} else
			checkScreen.title =
				hub.error !== null || unchecked.length
					? "Couldn't check everything"
					: 'Everything is up to date';
		checkScreen.done = true;
		await sleep(updateNow ? 4500 : 2200); // long enough to read the result
	} finally {
		checkScreen.hide();
		checking = false;
	}
}

/** "Check for updates" (the name bar's button, and the Updates card's): the button says how it went for a moment. */
export async function checkFromButton(): Promise<void> {
	if (checking) return;
	checkButton.start();
	try {
		await checkAll();
	} finally {
		const title = checkScreen.title;
		checkButton.finish(
			/up to date/i.test(title)
				? '✓ Up to date'
				: /is updated/i.test(title)
					? '✓ Updated'
					: /^Later/.test(title)
						? 'Updates found (not downloaded)'
						: "Couldn't check everything"
		);
	}
}

/** the "Clear the log" button in Settings */
export async function clearUpdateLog(): Promise<void> {
	const release = pressButton('clearLog');
	try {
		await call('updateLog', { clear: true });
		toast('The update log is cleared.');
	} catch (e) {
		toast(errorMessage(e));
	} finally {
		release();
	}
}

export async function showUpdateLog(): Promise<void> {
	let text: string;
	try {
		// the desktop app answers with the log's text ("" comes back as an empty object), Android with { text }
		const answer = await call('updateLog', {});
		text = typeof answer === 'string' ? answer : asString(prop(answer, 'text'));
	} catch (e) {
		text = errorMessage(e);
	}
	overlays.updateLog = {
		text: text || 'Nothing yet: it fills in at the next update.'
	};
}

/** the "Clear the log" button of the open update log */
export async function clearOpenUpdateLog(): Promise<void> {
	const log = overlays.updateLog;
	try {
		await call('updateLog', { clear: true });
		if (log) log.text = 'Cleared. It fills in again at the next update.';
	} catch (e) {
		toast(errorMessage(e));
	}
}
