import { updates } from '@agoldenhub/page';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { HostBridge } from '@agoldenhub/page';
import type { SelfUpdates } from '../../src/updates/selfUpdates.svelte.js';
import { type FakeHosts, updaterOn } from '../fakes.js';

type Answer = () => unknown;

let hosts: FakeHosts = { info: { version: '', platform: 'web' } };
let updater: SelfUpdates;
let onCallDone: HostBridge['onCallDone'];

/** the desktop app: each call takes the next answer for its name (the last one repeats); remembers the names */
function desktop(answers: Partial<Record<string, Answer[]>>) {
	const names: string[] = [];
	const used: Record<string, number> = {};
	hosts.desktop = {
		call: (name) => {
			names.push(name);
			const list = answers[name] ?? [];
			const at = used[name] ?? 0;
			used[name] = at + 1;
			const answer = (list[at] ?? list.at(-1))?.() ?? {};
			return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
		}
	};
	return names;
}

const UP_TO_DATE = () => ({ available: false, current: '1.4.0' });
const NEWER = () => ({ available: true, latest: '1.5.0', current: '1.4.0' });
const failing = (code: string) => () => ({ error: code });

beforeEach(() => {
	updates.setInstallNow(false);
	hosts = { info: { version: '1.4.0', platform: 'windows' } };
	({ updater, onCallDone } = updaterOn(hosts));
});
afterEach(() => {
	vi.useRealTimers();
});

test('an up-to-date check says so, with the version the host has', async () => {
	desktop({ updateCheck: [() => ({ available: false, current: '1.4.2' })] });
	expect(await updater.check()).toBe('You have the latest version (v1.4.2).');
});

test('an up-to-date check shows its answer on the update line, with no newer version', async () => {
	updater.latest = '1.3.0';
	desktop({ updateCheck: [UP_TO_DATE] });
	await updater.check();
	expect([updater.message, updater.latest]).toEqual(['You have the latest version (v1.4.0).', '']);
});

test('an up-to-date check without the current version names the one the app said at start', async () => {
	hosts.info = { version: '1.3.9', platform: 'linux' };
	desktop({ updateCheck: [() => ({ available: false })] });
	expect(await updater.check()).toBe('You have the latest version (v1.3.9).');
});

test('a check says "Checking…" while it waits', () => {
	desktop({ updateCheck: [UP_TO_DATE] });
	void updater.check();
	expect([updater.message, updater.busy]).toEqual(['Checking…', true]);
});

test('a check is no longer busy once answered', async () => {
	desktop({ updateCheck: [UP_TO_DATE] });
	await updater.check();
	expect(updater.busy).toBe(false);
});

test('a newer version is kept for the "Update to" button, and the line is cleared', async () => {
	updater.message = 'old words';
	desktop({ updateCheck: [NEWER] });
	await updater.check();
	expect([updater.latest, updater.message]).toEqual(['1.5.0', '']);
});

test('a newer version is not installed unless "Install right away" is on', async () => {
	const names = desktop({ updateCheck: [NEWER] });
	await updater.check();
	expect(names).toEqual(['updateCheck']);
});

test('with "Install right away" on, a check the user started installs what it finds', async () => {
	updates.setInstallNow(true);
	const names = desktop({ updateCheck: [NEWER] });
	expect([await updater.check(), names]).toEqual(['Restarting…', ['updateCheck', 'updateInstall']]);
});

test('with "Install right away" on, the check at start-up only says what it found', async () => {
	updates.setInstallNow(true);
	const names = desktop({ updateCheck: [NEWER] });
	await updater.check(false);
	expect([names, updater.latest]).toEqual([['updateCheck'], '1.5.0']);
});

test('a check while one is running asks nothing and gives the line as it is', async () => {
	const names = desktop({ updateCheck: [UP_TO_DATE] });
	updater.busy = true;
	updater.message = 'Checking…';
	expect([await updater.check(), names]).toEqual(['Checking…', []]);
});

test('a check with no network is tried once more after 1.2 s', async () => {
	vi.useFakeTimers();
	const names = desktop({ updateCheck: [failing('network'), UP_TO_DATE] });
	const answer = updater.check();
	await vi.advanceTimersByTimeAsync(1199);
	const before = names.length;
	await vi.advanceTimersByTimeAsync(1);
	expect([before, names.length, await answer]).toEqual([
		1,
		2,
		'You have the latest version (v1.4.0).'
	]);
});

test('a check with no network twice says GitHub could not be reached', async () => {
	vi.useFakeTimers();
	const names = desktop({ updateCheck: [failing('network')] });
	const answer = updater.check();
	await vi.advanceTimersByTimeAsync(1200);
	expect([await answer, names]).toEqual([
		"Couldn't reach GitHub. Check your connection and try again.",
		['updateCheck', 'updateCheck']
	]);
});

test('any other error is not retried and is explained', async () => {
	const names = desktop({ updateCheck: [failing('no-token')] });
	expect([await updater.check(), names]).toEqual([
		"This build can't check for updates.",
		['updateCheck']
	]);
});

test('an error with no sentence of its own names its code', async () => {
	desktop({ updateCheck: [failing('boom')] });
	expect(await updater.check()).toBe("Couldn't check for updates (boom).");
});

test('a check in a plain browser fails with the no-host sentence as its code', async () => {
	expect(await updater.check()).toBe(
		"Couldn't check for updates (Open this inside the aGoldenNoise app.)."
	);
});

test('a failed check is no longer busy', async () => {
	desktop({ updateCheck: [failing('no-token')] });
	await updater.check();
	expect(updater.busy).toBe(false);
});

test('an answer that is no object counts as up to date', async () => {
	desktop({ updateCheck: [() => 'yes'] });
	expect(await updater.check()).toBe('You have the latest version (v1.4.0).');
});

test('install says "Downloading…" while it waits', () => {
	desktop({});
	void updater.install();
	expect([updater.message, updater.busy]).toEqual(['Downloading…', true]);
});

test('install on the desktop says it is restarting', async () => {
	const names = desktop({});
	expect([await updater.install(), names, updater.busy]).toEqual([
		'Restarting…',
		['updateInstall'],
		false
	]);
});

test('install on Android says to tap Install when Android asks', async () => {
	hosts.info = { version: '1.4.0', platform: 'android' };
	hosts.android = {
		call: (_name, _args, id) => {
			queueMicrotask(() => {
				onCallDone(id, true, '{}');
			});
		}
	};
	expect(await updater.install()).toBe('Tap Install when Android asks.');
});

test('a failed install explains its code', async () => {
	desktop({ updateInstall: [failing('permission')] });
	expect(await updater.install()).toBe('Allow installs from aGoldenNoise, then try again.');
});

test('install while busy asks nothing', async () => {
	const names = desktop({});
	updater.busy = true;
	updater.message = 'Checking…';
	expect([await updater.install(), names]).toEqual(['Checking…', []]);
});

test('force checks, then installs even when this is the newest version', async () => {
	const names = desktop({ updateCheck: [UP_TO_DATE] });
	expect([await updater.force(), names]).toEqual(['Restarting…', ['updateCheck', 'updateInstall']]);
});

test('force whose check fails installs nothing and says why', async () => {
	const names = desktop({ updateCheck: [failing('no-asset')] });
	expect([await updater.force(), names]).toEqual([
		"The new version isn't ready yet. Try again in a minute.",
		['updateCheck']
	]);
});

test('force retries a check with no network once, then installs', async () => {
	vi.useFakeTimers();
	const names = desktop({ updateCheck: [failing('network'), UP_TO_DATE] });
	const answer = updater.force();
	await vi.advanceTimersByTimeAsync(1200);
	expect([await answer, names]).toEqual([
		'Restarting…',
		['updateCheck', 'updateCheck', 'updateInstall']
	]);
});

test('the download progress shows on the update line as a whole percentage', () => {
	updater.downloadProgress(42.6);
	expect(updater.message).toBe('Downloading… 43%');
});
