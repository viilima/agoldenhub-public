// What the buttons of the Apps tab do, and keeping the list up to date.
import { tick } from 'svelte';
import { claude } from '#lib/claude/index.js';
import { asString, asStrings, errorMessage, sleep, tidyVersion } from '@agoldenhub/types';
import { type BooleanSetting, parseHubInfo } from '#lib/contract/index.js';
import { hub, overlays, toast } from '#lib/state/index.js';
import type { WhatsNewContent } from '#lib/state/hub.svelte.js';
import { writeJson } from '@agoldenhub/page';
import { call, callRecord } from '#lib/bridge.js';
import { isDesktop } from './model.js';

export async function loadStatus({
	askGitHub = false
}: { askGitHub?: boolean } = {}): Promise<void> {
	try {
		const info = parseHubInfo(await call('status', { fresh: askGitHub }));
		if (!info) throw new Error("The app's answer couldn't be read.");
		hub.receive(info);
		hub.error = null;
		writeJson('hub.last', info);
	} catch (e) {
		hub.error = errorMessage(e);
	}
}

/* which apps are open: checked every 12 s while aGoldenHub is in view (on Windows: only while its window is the one
in front), right away when it comes back, and just after Open / Stop, so Open turns into Stop / Force close */
let polling = false,
	pollAgain = false;
export async function pollRunning(): Promise<void> {
	if (!hub.apps.length) return;
	if (polling) {
		pollAgain = true;
		return;
	} // one is on its way: ask again once it's back (its answer may be from before)
	polling = true;
	try {
		const answer = await callRecord('running', {});
		const running = new Set(asStrings(answer.keys));
		for (const app of hub.apps) {
			const isRunning = running.has(app.key);
			if (app.running !== isRunning) app.running = isRunning;
		}
	} catch {
	} finally {
		polling = false;
		if (pollAgain) {
			pollAgain = false;
			void pollRunning();
		}
	}
}

export const inView = (): boolean =>
	document.visibilityState === 'visible' &&
	(!isDesktop(hub.status.platform) || document.hasFocus());

/** shows a failed button's reason */
async function guarded(action: () => Promise<unknown>): Promise<void> {
	try {
		await action();
	} catch (err) {
		toast(errorMessage(err), 6000);
	}
}

/* Opening an app (the tiles at the top, Open on a card, the tile pop-up): right away its tile / button shows it's
starting and can't be pressed again; once its program is running, "aGoldenX is open"; nothing after 15 seconds, or No
in Windows' administrator prompt: it says so. Only this PC is asked (which apps run); nothing goes online. */
export async function openApp(key: string): Promise<void> {
	const app = hub.find(key);
	if (!app || hub.starting[key]) return;
	const end = (message: string, ms?: number): void => {
		delete hub.starting[key];
		if (message) toast(message, ms || 6000, true);
	};
	const wasRunning = app.running;
	const before = app.last;
	app.last = Date.now(); // its tile goes right after the running ones at once
	hub.starting[key] = true;
	let answer: Record<string, unknown>;
	try {
		answer = await callRecord('open', { key });
	} catch (err) {
		app.last = before;
		end(`${app.name} didn't start: ${errorMessage(err)}`, 9000);
		return;
	}
	const note = asString(answer.note);
	if (answer.cancelled) {
		app.last = before;
		end(`Cancelled in Windows' prompt: ${app.name} wasn't opened.`, 8000);
		return;
	}
	if (!isDesktop(hub.status.platform)) {
		end(note, 5000);
		return;
	} // the phone: Android opens it right away
	if (wasRunning || answer.front) {
		end(note || `${app.name} is open`, 5000);
		void pollRunning();
		return;
	}
	const startedAt = Date.now();
	while (Date.now() - startedAt < 15000) {
		await sleep(700);
		try {
			const running = await callRecord('running', {});
			if (asStrings(running.keys).includes(key)) {
				app.running = true;
				end(`${app.name} is open`, 5000);
				void pollRunning();
				return;
			}
		} catch {}
	}
	end(
		`${app.name} didn't start${note ? ` (${note})` : ' (nothing was running 15 seconds later)'}.`,
		10000
	);
	void pollRunning();
}

/** `which`: the folder the app saves its files in, or the one it is installed in */
export const openFolder = (key: string, which: 'files' | 'folder'): Promise<void> =>
	guarded(async () => {
		const answer = await callRecord('folder', {
			key,
			kind: which === 'files' ? 'files' : 'install'
		});
		if (answer.note) toast(asString(answer.note), 5000);
	});

export const openGitHub = (key: string): Promise<void> =>
	guarded(async () => {
		const app = hub.find(key);
		if (!app) return;
		// a catalog repo without an owner is under SirGoldenTaco (catalog.md)
		const slug = app.repo.includes('/') ? app.repo : `SirGoldenTaco/${app.repo}`;
		await call('link', { url: `https://github.com/${slug}` });
	});

export const locate = (key: string): Promise<void> =>
	guarded(async () => {
		await call('locate', { key });
		await loadStatus();
	});

export const setInstallDir = (choice: 'pick' | 'default'): Promise<void> =>
	guarded(async () => {
		await call('settings', { installDir: choice });
		await loadStatus();
	});

/** greys a button out (with other words on it, if given) until the returned function is called */
export function pressButton(id: string, label?: string): () => void {
	hub.pressed[id] = label === undefined ? {} : { label };
	return () => {
		delete hub.pressed[id];
	};
}

export const uninstall = (key: string): Promise<void> =>
	guarded(async () => {
		const release = pressButton(`${key}:uninstall`);
		const answer = await callRecord('uninstall', { key }).finally(() => {
			release();
			delete hub.progress[key];
		});
		if (answer.note) toast(asString(answer.note), 6000);
		await loadStatus();
	});

export const closeApp = (key: string, action: 'stop' | 'forceClose'): Promise<void> =>
	guarded(async () => {
		const release = pressButton(`${key}:${action}`, action === 'stop' ? 'Stopping…' : 'Closing…');
		const answer = await callRecord(action, { key }).finally(release);
		if (answer.note) toast(asString(answer.note), 5000);
		const app = hub.find(key);
		if (app && !answer.cancelled) app.running = false; // Open is back right away; the check below puts Stop back if it's still running
		await pollRunning();
	});

/* ✨ What's new: what changed between the version you have and the newest, put in plain words by Claude (with your
own key, Settings → Claude) from the changes' own descriptions */
export const explainWhatsNew = (key: string): Promise<void> =>
	guarded(async () => {
		const app = hub.find(key);
		if (!app) return;
		// new on the card: added at its end; the next list from the app puts it in its place above the buttons
		const show = (content: WhatsNewContent): void => {
			const atEnd = hub.whatsNew[key] ? hub.whatsNew[key].atEnd : true;
			hub.whatsNew[key] = { ...content, atEnd };
		};
		if (!claude.ready()) {
			show({ kind: 'nokey' });
			return;
		}
		show({ kind: 'reading' });
		try {
			const answer = await callRecord('changes', {
				repo: app.repo,
				from: tidyVersion(app.version),
				to: tidyVersion(app.latest)
			});
			const changes = asStrings(answer.commits);
			if (!changes.length) {
				show({ kind: 'none' });
				return;
			}
			const reply = await claude.ask('agoldenhub', {
				model: 'claude-haiku-5-5',
				max_tokens: 900,
				messages: [
					{
						role: 'user',
						content: `These are the developer's notes for the changes in the app ${
							app.name
						} between version ${tidyVersion(app.version)} and ${tidyVersion(
							app.latest
						)}:\n\n${changes
							.join('\n---\n')
							.slice(
								0,
								30000
							)}\n\nTell the app's user what's new for them, in plain words, as 3 to 8 short Markdown bullets (most useful first). Leave out internal or build-only changes.`
					}
				]
			});
			show({
				kind: 'answer',
				version: tidyVersion(app.latest),
				blocks: claude.markdownToHtml(claude.replyText(reply))
			});
		} catch (error) {
			show({ kind: 'error', message: errorMessage(error) });
		}
	});

/** a card's "Run as administrator" switch was flipped: turning it on shows what it means and needs "Turn it on". The
switch shows what is being asked meanwhile, and goes back to what is really set when that didn't happen. */
export async function setAdmin(key: string, wanted: boolean): Promise<void> {
	const app = hub.find(key);
	if (!app) return;
	hub.adminSwitch[key] = wanted;
	try {
		if (wanted) {
			// off while the question is up: it only turns on after "Turn it on"
			await tick();
			hub.adminSwitch[key] = false;
			if (!(await overlays.askAdmin(app))) return;
			hub.adminSwitch[key] = true;
		}
		const answer = await callRecord('settings', { admin: { key, on: wanted } });
		const now = hub.find(key);
		if (now) now.admin = !!answer.admin;
		toast(
			answer.admin
				? 'It opens as administrator from here now (Windows asks each time).'
				: 'It opens normally again.'
		);
	} catch (error) {
		toast(errorMessage(error));
	} finally {
		delete hub.adminSwitch[key];
	}
}

// what's said when a switch in Settings is turned on or off (the others say nothing)
const SETTING_NOTES: Partial<Record<BooleanSetting, { on: string; off: string; ms?: number }>> = {
	notify: {
		on: "You'll get a notification when an app has an update.",
		off: 'Update notifications are off.'
	},
	menu: {
		on: 'Your installed apps are in the app menu now.',
		off: "aGoldenHub's entries are out of the app menu."
	},
	root: {
		on: 'Root installs are on: no more Android prompts.',
		off: 'Root installs are off.',
		ms: 5000
	},
	auto: {
		on: 'Your apps will update by themselves from now on.',
		off: 'Automatic updates are off.',
		ms: 5000
	}
};

/** a switch in Settings (notify, startup, useTrack, shortcut, menu, root, auto): shown at once, then saved by the app;
 * one that didn't take goes back. Then the status is asked again. */
export async function changeSetting(setting: BooleanSetting, on: boolean): Promise<void> {
	const before = hub.status[setting];
	hub.status = { ...hub.status, [setting]: on };
	try {
		await call('settings', { [setting]: on });
		const note = SETTING_NOTES[setting];
		if (note) toast(on ? note.on : note.off, note.ms);
	} catch (err) {
		hub.status = { ...hub.status, [setting]: before };
		toast(errorMessage(err));
	}
	void loadStatus();
}
