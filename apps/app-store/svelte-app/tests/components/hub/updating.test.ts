import { type AppEntry, emptyHubInfo } from '#lib/contract/index.js';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { install, updateAll } from '#lib/components/hub/updating.js';
import { hub, toastState } from '#lib/state/index.js';
import { app } from '../../fixtures.js';

/** a desktop host (window.HUBW) whose apps and install answers the test sets */
let apps: AppEntry[] = [];
let installAnswers: Record<string, (Record<string, unknown> | Error)[] | undefined> = {};
const calls: [string, Record<string, unknown>][] = [];

function hostCall(name: string, args: Record<string, unknown>): Promise<unknown> {
	calls.push([name, args]);
	if (name === 'status') return Promise.resolve({ ...emptyHubInfo(), platform: 'windows', apps });
	if (name === 'install') {
		const key = String(args.key);
		const answer = installAnswers[key]?.shift() ?? { ok: true };
		if (answer instanceof Error) return Promise.reject(answer);
		if (answer.ok !== false && !answer.skipped)
			apps = apps.map((entry) => (entry.key === key ? { ...entry, updatable: false } : entry));
		return Promise.resolve(answer);
	}
	return Promise.resolve({});
}

const installed = (): string[] =>
	calls.filter(([name]) => name === 'install').map(([, args]) => String(args.key));

beforeEach(async () => {
	calls.length = 0;
	installAnswers = {};
	apps = [];
	window.HUBW = { call: hostCall };
	toastState.close();
	hub.receive({ ...emptyHubInfo(), platform: 'windows', apps });
	await Promise.resolve();
});
afterEach(() => {
	delete window.HUBW;
});

describe('install', () => {
	test('asks the host, shows its note, then reloads the list', async () => {
		apps = [app({ key: 'gif', updatable: true })];
		installAnswers.gif = [{ ok: true, note: 'aGoldenGif 1.3 installed' }];
		const result = await install('gif');
		expect(result).toEqual({ ok: true, skipped: false, note: 'aGoldenGif 1.3 installed' });
		expect(calls.map(([name]) => name)).toEqual(['install', 'status']);
		expect(calls[0]?.[1]).toEqual({ key: 'gif', all: false });
		expect(toastState.message).toBe('aGoldenGif 1.3 installed');
		expect(hub.find('gif')?.updatable).toBe(false);
		expect(hub.busy.gif).toBeUndefined();
	});

	test('a failure is a result with the reason, and the busy mark goes away', async () => {
		installAnswers.gif = [new Error('Download failed')];
		hub.progress.gif = { pct: 50, text: 'Downloading' };
		const result = await install('gif');
		expect(result).toEqual({ ok: false, note: 'Download failed' });
		expect(toastState.message).toBe('Download failed');
		expect(hub.busy.gif).toBeUndefined();
		expect(hub.progress.gif).toBeUndefined();
	});

	test('as part of Update all it says nothing itself', async () => {
		installAnswers.gif = [{ ok: false, note: 'in use' }];
		const result = await install('gif', true);
		expect(result.ok).toBe(false);
		expect(toastState.shown).toBe(false);
	});

	test('already busy: does nothing, and leaves the other run’s busy mark', async () => {
		hub.busy.gif = true;
		const result = await install('gif');
		expect(result.skipped).toBe(true);
		expect(installed()).toEqual([]);
		expect(hub.busy.gif).toBe(true);
		delete hub.busy.gif;
	});
});

describe('updateAll skips busy apps', () => {
	test('an app already installing is left to that run', async () => {
		apps = [
			app({ key: 'a', name: 'A', updatable: true }),
			app({ key: 'b', name: 'B', updatable: true })
		];
		hub.receive({ ...emptyHubInfo(), platform: 'windows', apps });
		hub.busy.a = true;
		await updateAll();
		expect(installed()).toEqual(['b']);
		delete hub.busy.a;
	});
});

describe('updateAll', () => {
	test('one app at a time; a failed one gets a second try; the summary says what happened', async () => {
		apps = [
			app({ key: 'a', name: 'A', updatable: true }),
			app({ key: 'b', name: 'B', updatable: true }),
			app({ key: 'c', name: 'C', updatable: true }),
			app({ key: 'd', name: 'D' })
		];
		hub.receive({ ...emptyHubInfo(), platform: 'windows', apps });
		installAnswers.b = [{ ok: false, note: 'busy' }];
		installAnswers.c = [{ skipped: true, note: 'it is open' }];
		await updateAll();
		expect(installed()).toEqual(['a', 'b', 'c', 'b']);
		const log = calls.find(([name]) => name === 'updateLog');
		expect(log?.[1]).toEqual({ note: 'Updated: A, B. Not now: C (it is open)' });
		expect(toastState.message).toBe('Updated: A, B. Not now: C (it is open)');
	});

	test('a second failure is reported', async () => {
		apps = [app({ key: 'a', name: 'A', updatable: true })];
		hub.receive({ ...emptyHubInfo(), platform: 'windows', apps });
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
		apps = [app({ key: 'a', name: 'A', updatable: true })];
		hub.receive({ ...emptyHubInfo(), platform: 'windows', apps });
		await Promise.all([updateAll(), updateAll()]);
		expect(installed()).toEqual(['a']);
	});
});
