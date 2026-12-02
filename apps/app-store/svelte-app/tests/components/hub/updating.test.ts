import type { AppEntry } from '#lib/contract/index.js';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
	checkAll,
	checkFromButton,
	clearOpenUpdateLog,
	clearUpdateLog,
	install,
	showUpdateLog,
	updateAll,
	updateAllFromBar
} from '#lib/components/hub/updating.js';
import { checkButton, checkScreen, hub, overlays, toastState, updates } from '#lib/state/index.js';
import { app, deferred, type FakeHost, fakeDesktopHost, hubInfo } from '../../fixtures.js';

/** a desktop host whose apps and install answers the test sets; a good install makes the app up to date */
let apps: AppEntry[] = [];
let installAnswers: Record<string, (Record<string, unknown> | Error)[] | undefined> = {};
let host: FakeHost;

function installAnswer(args: Record<string, unknown>): Record<string, unknown> {
	const key = String(args.key);
	const answer = installAnswers[key]?.shift() ?? { ok: true };
	if (answer instanceof Error) throw answer;
	if (answer.ok !== false && !answer.skipped)
		apps = apps.map((entry) => (entry.key === key ? { ...entry, updatable: false } : entry));
	return answer;
}

const installed = (): string[] => host.argsOf('install').map((args) => String(args.key));

/** these apps, on screen and at the host */
function listing(list: AppEntry[]): void {
	apps = list;
	hub.receive(hubInfo({ platform: 'windows', apps }));
}

beforeEach(() => {
	localStorage.clear();
	installAnswers = {};
	host = fakeDesktopHost({
		status: () => hubInfo({ platform: 'windows', apps }),
		install: installAnswer
	});
	toastState.close();
	checkScreen.hide();
	updates.setInstallNow(false);
	overlays.updateLog = null;
	listing([]);
	hub.error = null;
});
afterEach(() => {
	vi.useRealTimers();
	delete window.HUBW;
});

describe('install', () => {
	test('asks the host, shows its note, then reloads the list', async () => {
		listing([app({ key: 'gif', updatable: true })]);
		installAnswers.gif = [{ ok: true, note: 'aGoldenGif 1.3 installed' }];
		const result = await install('gif');
		expect(result).toEqual({ ok: true, skipped: false, note: 'aGoldenGif 1.3 installed' });
		expect(host.names()).toEqual(['install', 'status']);
		expect(host.argsOf('install')).toEqual([{ key: 'gif', all: false }]);
		expect(toastState.message).toBe('aGoldenGif 1.3 installed');
		expect(hub.find('gif')?.updatable).toBe(false);
		expect(hub.installing.gif).toBeUndefined();
	});

	test('busy while it runs', async () => {
		const answer = deferred();
		host.handlers.install = () => answer.promise;
		const pending = install('gif');
		expect(hub.installing.gif).toBe(true);
		answer.resolve({ ok: true });
		await pending;
		expect(hub.installing.gif).toBeUndefined();
	});

	test('a failure is a result with the reason, and the busy mark goes away', async () => {
		installAnswers.gif = [new Error('Download failed')];
		hub.progress.gif = { pct: 50, text: 'Downloading' };
		const result = await install('gif');
		expect(result).toEqual({ ok: false, note: 'Download failed' });
		expect(toastState.message).toBe('Download failed');
		expect(hub.installing.gif).toBeUndefined();
		expect(hub.progress.gif).toBeUndefined();
	});

	test('an answer that is not an object counts as done, with nothing to say', async () => {
		host.handlers.install = () => 'ok';
		expect(await install('gif')).toEqual({ ok: true, skipped: false, note: '' });
		expect(toastState.shown).toBe(false);
	});

	test('as part of Update all it says nothing itself', async () => {
		installAnswers.gif = [{ ok: false, note: 'in use' }];
		const result = await install('gif', true);
		expect(result.ok).toBe(false);
		expect(host.argsOf('install')).toEqual([{ key: 'gif', all: true }]);
		expect(toastState.shown).toBe(false);
	});
});

describe('updateAll', () => {
	test('one app at a time; a failed one gets a second try; the summary says what happened', async () => {
		listing([
			app({ key: 'a', name: 'A', updatable: true }),
			app({ key: 'b', name: 'B', updatable: true }),
			app({ key: 'c', name: 'C', updatable: true }),
			app({ key: 'd', name: 'D' })
		]);
		installAnswers.b = [{ ok: false, note: 'busy' }];
		installAnswers.c = [{ skipped: true, note: 'it is open' }];
		await updateAll();
		expect(installed()).toEqual(['a', 'b', 'c', 'b']);
		expect(host.argsOf('updateLog')).toEqual([{ note: 'Updated: A, B. Not now: C (it is open)' }]);
		expect(toastState.message).toBe('Updated: A, B. Not now: C (it is open)');
	});

	test('each app is announced while it installs', async () => {
		listing([
			app({ key: 'a', name: 'A', updatable: true }),
			app({ key: 'b', name: 'B', updatable: true })
		]);
		const seen: string[] = [];
		host.handlers.install = (args) => {
			seen.push(toastState.message);
			return installAnswer(args);
		};
		await updateAll();
		expect(seen).toEqual(['Updating A (1 of 2)…', 'Updating B (2 of 2)…']);
	});

	test('a second failure is reported', async () => {
		listing([app({ key: 'a', name: 'A', updatable: true })]);
		installAnswers.a = [new Error('no disk'), new Error('still no disk')];
		await updateAll();
		expect(installed()).toEqual(['a', 'a']);
		expect(toastState.message).toBe("Didn't update: A (still no disk)");
	});

	test('nothing to update', async () => {
		await updateAll();
		expect(installed()).toEqual([]);
		expect(toastState.message).toBe('Nothing to update.');
	});

	test('pressing it again while it runs does not start a second round', async () => {
		listing([app({ key: 'a', name: 'A', updatable: true })]);
		await Promise.all([updateAll(), updateAll()]);
		expect(installed()).toEqual(['a']);
	});

	test('a log that cannot be written does not stop it', async () => {
		listing([app({ key: 'a', name: 'A', updatable: true })]);
		host.handlers.updateLog = () => {
			throw new Error('read-only');
		};
		await updateAll();
		expect(toastState.message).toBe('Updated: A.');
	});

	test('aGoldenHub goes last, 2.5 s after the summary, which is kept for after its restart', async () => {
		vi.useFakeTimers({ now: 1_000_000 });
		listing([
			app({ key: 'hub', name: 'aGoldenHub', updatable: true }),
			app({ key: 'a', name: 'A', updatable: true })
		]);
		const pending = updateAll();
		await vi.advanceTimersByTimeAsync(0);
		expect(installed()).toEqual(['a']);
		const summary = 'Updated: A. aGoldenHub updates last and restarts now.';
		expect(toastState.message).toBe(summary);
		expect(JSON.parse(localStorage.getItem('hub.lastAll') ?? 'null')).toEqual({
			at: 1_000_000,
			text: summary
		});
		await vi.advanceTimersByTimeAsync(2500);
		await pending;
		expect(installed()).toEqual(['a', 'hub']);
		expect(host.argsOf('install').at(-1)).toEqual({ key: 'hub', all: true });
	});

	test('without aGoldenHub in it, nothing is kept for after a restart', async () => {
		listing([app({ key: 'a', name: 'A', updatable: true })]);
		await updateAll();
		expect(localStorage.getItem('hub.lastAll')).toBeNull();
	});
});

test('updateAllFromBar holds the Update all button until it is done', async () => {
	listing([app({ key: 'a', name: 'A', updatable: true })]);
	const answer = deferred();
	host.handlers.install = () => answer.promise;
	const pending = updateAllFromBar();
	expect(hub.pressed.all).toEqual({});
	answer.resolve({ ok: true });
	await pending;
	expect(hub.pressed.all).toBeUndefined();
});

describe('checkAll (the "Checking for updates" screen)', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	/** runs the check to its end, past the time the result stays up */
	async function checkedThrough(): Promise<void> {
		const pending = checkAll();
		await vi.advanceTimersByTimeAsync(10_000);
		await pending;
	}

	test('up to date: says so, then goes away after a moment', async () => {
		listing([app({ key: 'a', name: 'A' })]);
		const pending = checkAll();
		expect(checkScreen.open).toBe(true);
		await vi.advanceTimersByTimeAsync(0);
		expect(host.argsOf('status')).toEqual([{ fresh: true }]);
		expect(checkScreen.title).toBe('Everything is up to date');
		expect(checkScreen.appsLine).toEqual({ bold: '', rest: 'up to date' });
		expect(checkScreen.done).toBe(true);
		await vi.advanceTimersByTimeAsync(2200);
		await pending;
		expect(checkScreen.open).toBe(false);
	});

	test('updates found: offers Update all; Later downloads nothing', async () => {
		listing([
			app({ key: 'a', name: 'A', updatable: true }),
			app({ key: 'b', name: 'B', updatable: true })
		]);
		const pending = checkAll();
		await vi.advanceTimersByTimeAsync(0);
		expect(checkScreen.title).toBe('2 updates found');
		expect(checkScreen.appsLine).toEqual({ bold: '2 updates found', rest: ': A, B' });
		checkScreen.respond?.(false);
		await vi.advanceTimersByTimeAsync(2200);
		await pending;
		expect(checkScreen.title).toBe('Later: nothing was downloaded');
		expect(installed()).toEqual([]);
	});

	test('updates found: Update all installs them and says how it went', async () => {
		listing([app({ key: 'a', name: 'A', updatable: true })]);
		const pending = checkAll();
		await vi.advanceTimersByTimeAsync(0);
		expect(checkScreen.title).toBe('1 update found');
		checkScreen.respond?.(true);
		await vi.advanceTimersByTimeAsync(0);
		expect(installed()).toEqual(['a']);
		expect(checkScreen.title).toBe('Everything is updated');
		await vi.advanceTimersByTimeAsync(4500);
		await pending;
		expect(checkScreen.open).toBe(false);
	});

	test('an update that does not go through is said', async () => {
		listing([app({ key: 'a', name: 'A', updatable: true })]);
		installAnswers.a = [new Error('x'), new Error('x')];
		updates.setInstallNow(true);
		const pending = checkAll();
		await vi.advanceTimersByTimeAsync(0);
		expect(checkScreen.title).toBe("Some updates didn't go through");
		await vi.advanceTimersByTimeAsync(4500);
		await pending;
	});

	test('"Install right away" on: no question, the updates install at once', async () => {
		updates.setInstallNow(true);
		listing([app({ key: 'a', name: 'A', updatable: true })]);
		await checkedThrough();
		expect(installed()).toEqual(['a']);
		expect(checkScreen.title).toBe('Everything is updated');
	});

	test('GitHub out of reach: asks once more, then says it could not be reached', async () => {
		listing([
			app({ key: 'a', name: 'A', latestError: "Couldn't reach GitHub" }),
			app({ key: 'b', name: 'B', latestError: 'GitHub answered 503' }),
			app({ key: 's', name: 'S', selfUpdates: true })
		]);
		const pending = checkAll();
		await vi.advanceTimersByTimeAsync(0);
		expect(host.argsOf('status')).toHaveLength(1);
		await vi.advanceTimersByTimeAsync(1200);
		expect(host.argsOf('status')).toEqual([{ fresh: true }, { fresh: true }]);
		expect(checkScreen.appsLine).toEqual({
			bold: '',
			rest: "couldn't reach GitHub (check your connection)"
		});
		expect(checkScreen.title).toBe("Couldn't check everything");
		await vi.advanceTimersByTimeAsync(2200);
		await pending;
	});

	test('some apps out of reach: names them', async () => {
		listing([
			app({ key: 'a', name: 'A', latestError: "Couldn't reach GitHub" }),
			app({ key: 'b', name: 'B' })
		]);
		await checkedThrough();
		expect(checkScreen.appsLine).toEqual({ bold: '', rest: "couldn't check A" });
	});

	test('the second try can fix it', async () => {
		listing([app({ key: 'a', name: 'A', latestError: "Couldn't reach GitHub" })]);
		host.handlers.status = () => {
			const answer = hubInfo({ platform: 'windows', apps });
			apps = [app({ key: 'a', name: 'A' })];
			return answer;
		};
		await checkedThrough();
		expect(checkScreen.title).toBe('Everything is up to date');
	});

	test('a failed status: "couldn\'t be checked"', async () => {
		host.handlers.status = () => {
			throw new Error('offline');
		};
		await checkedThrough();
		expect(host.argsOf('status')).toHaveLength(2);
		expect(checkScreen.appsLine).toEqual({ bold: '', rest: "couldn't be checked" });
		expect(checkScreen.title).toBe("Couldn't check everything");
	});

	test('a second check while one runs is ignored', async () => {
		const first = checkAll();
		await checkAll();
		await vi.advanceTimersByTimeAsync(10_000);
		await first;
		expect(host.argsOf('status')).toHaveLength(1);
	});
});

describe('checkFromButton (the name bar’s button)', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	test.each([
		['up to date', [app({ key: 'a' })], undefined, '✓ Up to date'],
		['updated', [app({ key: 'a', updatable: true })], true, '✓ Updated'],
		[
			'left for later',
			[app({ key: 'a', updatable: true })],
			false,
			'Updates found (not downloaded)'
		],
		[
			'GitHub out of reach',
			[app({ key: 'a', latestError: "Couldn't reach GitHub" })],
			undefined,
			"Couldn't check everything"
		]
	] as const)('%s: the button says so for a moment', async (_, list, updateNow, label) => {
		listing([...list]);
		const pending = checkFromButton();
		expect(checkButton.busy).toBe(true);
		expect(checkButton.label).toBe('Checking for updates…');
		await vi.advanceTimersByTimeAsync(1200);
		if (updateNow !== undefined) checkScreen.respond?.(updateNow);
		// to just past its end: the result only stays on the button for 2.5 s
		const run = { finished: false };
		void pending.then(() => (run.finished = true));
		while (!run.finished) await vi.advanceTimersByTimeAsync(100);
		expect(checkButton.busy).toBe(false);
		expect(checkButton.label).toBe(label);
		await vi.advanceTimersByTimeAsync(2800);
		expect(checkButton.label).toBe('Check for updates');
	});
});

describe('the update log', () => {
	test('shows the log’s text', async () => {
		host.handlers.updateLog = () => 'line 1\nline 2';
		await showUpdateLog();
		expect(host.argsOf('updateLog')).toEqual([{}]);
		expect(overlays.updateLog).toEqual({ text: 'line 1\nline 2' });
	});

	test('an empty log says when it fills in', async () => {
		host.handlers.updateLog = () => ({});
		await showUpdateLog();
		expect(overlays.updateLog).toEqual({ text: 'Nothing yet: it fills in at the next update.' });
	});

	test('a log that cannot be read shows why', async () => {
		host.handlers.updateLog = () => {
			throw new Error('Not found');
		};
		await showUpdateLog();
		expect(overlays.updateLog).toEqual({ text: 'Not found' });
	});

	test('"Clear the log" in Settings: held while it runs, then says it is cleared', async () => {
		const answer = deferred();
		host.handlers.updateLog = () => answer.promise;
		const pending = clearUpdateLog();
		expect(hub.pressed.clearLog).toEqual({});
		answer.resolve(true);
		await pending;
		expect(host.argsOf('updateLog')).toEqual([{ clear: true }]);
		expect(hub.pressed.clearLog).toBeUndefined();
		expect(toastState.message).toBe('The update log is cleared.');
	});

	test('"Clear the log" failing says why and lets the button go', async () => {
		host.handlers.updateLog = () => {
			throw new Error('locked');
		};
		await clearUpdateLog();
		expect(toastState.message).toBe('locked');
		expect(hub.pressed.clearLog).toBeUndefined();
	});

	test('"Clear the log" of the open log empties what it shows', async () => {
		host.handlers.updateLog = () => 'old lines';
		await showUpdateLog();
		host.handlers.updateLog = () => true;
		await clearOpenUpdateLog();
		expect(overlays.updateLog).toEqual({
			text: 'Cleared. It fills in again at the next update.'
		});
	});

	test('"Clear the log" of the open log failing keeps the text and says why', async () => {
		host.handlers.updateLog = () => 'old lines';
		await showUpdateLog();
		host.handlers.updateLog = () => {
			throw new Error('locked');
		};
		await clearOpenUpdateLog();
		expect(overlays.updateLog).toEqual({ text: 'old lines' });
		expect(toastState.message).toBe('locked');
	});
});
