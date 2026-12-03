// Starting the main screen.
import { checkScreen, hub, toast } from '#lib/state/index.js';
import { isRecord } from '@agoldenhub/types';
import { parseHubInfo } from '#lib/contract/index.js';
import { onShown, readJson, remove } from '@agoldenhub/page';
import { claudeKey } from '#lib/claude/index.js';
import { inView, loadStatus, pollRunning } from './actions.js';

/** window.hubProgress: how far an install or uninstall is */
export function onProgress(key: string, pct: number, text: string): void {
	hub.progress[key] = { pct, text };
	if (checkScreen.open) checkScreen.progress(pct);
}

/** Before the first render: the list from last time, shown right away (the real check replaces it a moment later). */
export function prepareHub(): void {
	const cached = readJson('hub.last');
	const info = isRecord(cached) && cached.apps ? parseHubInfo(cached) : null;
	if (info && !hub.apps.length) hub.receive(info);
}

/** Once the page is on screen. @returns {() => void} stops what is still pending, and the regular checks */
export function runHub(): () => void {
	// the desktop app keeps the Claude key: whether it has one (and an earlier version's key moves into it)
	void claudeKey.load();
	void (async () => {
		await loadStatus();
		const info = hub.status;
		if (info.notify && (!info.checkedAt || Date.now() - info.checkedAt > 600000))
			await loadStatus({ askGitHub: true });
	})();
	// after "Update all" restarted aGoldenHub: what it did, once (also in Settings → Show the update log)
	let lastAllNote: ReturnType<typeof setTimeout> | undefined;
	const last = readJson('hub.lastAll');
	remove('hub.lastAll');
	if (
		isRecord(last) &&
		typeof last.text === 'string' &&
		Date.now() - Number(last.at) < 20 * 60000
	) {
		const summary = last.text;
		lastAllNote = setTimeout(() => {
			toast(
				`Last Update all: ${summary.replace(
					' aGoldenHub updates last and restarts now.',
					''
				)} (Settings → Show the update log)`,
				20000
			);
		}, 1500);
	}
	// back in view: which apps run may have changed meanwhile
	const stopShown = onShown(() => {
		if (inView()) void pollRunning();
	});
	const timer = setInterval(() => {
		hub.now = Date.now(); // "Last checked … ago" moves on
		if (inView()) void pollRunning();
	}, 12000);
	return () => {
		clearTimeout(lastAllNote);
		clearInterval(timer);
		stopShown();
	};
}
