import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { onProgress, prepareHub, runHub } from '#lib/components/hub/start.js';
import type { HubInfo } from '#lib/contract/index.js';
import { checkScreen, hub, toastState } from '#lib/state/index.js';
import { app, type FakeHost, fakeDesktopHost, hubInfo } from '../../fixtures.js';

const NOW = 1_700_000_000_000;
const MINUTE = 60_000;

let host: FakeHost;
/** what the host answers to `status` */
let status: HubInfo;
let stop: (() => void) | undefined;

beforeEach(() => {
	vi.useFakeTimers({ now: NOW });
	localStorage.clear();
	toastState.close();
	checkScreen.hide();
	hub.receive(hubInfo());
	hub.hasList = false;
	hub.error = null;
	status = hubInfo({ platform: 'windows', apps: [app({ key: 'gif' })] });
	host = fakeDesktopHost({ status: () => status, running: () => ({ keys: [] }) });
});
afterEach(() => {
	stop?.();
	stop = undefined;
	vi.useRealTimers();
	vi.restoreAllMocks();
	delete window.HUBW;
});

describe('onProgress (window.hubProgress)', () => {
	test('records how far the app’s install is', () => {
		onProgress('gif', 40, 'Downloading 4 of 10 MB');
		expect(hub.progress.gif).toEqual({ pct: 40, text: 'Downloading 4 of 10 MB' });
	});

	test('while the check screen is up, its bar follows too (never thinner than 3%)', () => {
		onProgress('gif', 50, '');
		expect(checkScreen.barShown).toBe(false);
		checkScreen.show();
		onProgress('gif', 1, '');
		expect(checkScreen.barShown).toBe(true);
		expect(checkScreen.barWidth).toBe('3%');
		onProgress('gif', 60, '');
		expect(checkScreen.barWidth).toBe('60%');
	});
});

describe('prepareHub', () => {
	const saved = (value: unknown): void => {
		localStorage.setItem('hub.last', JSON.stringify(value));
	};

	test('shows the list from last time before the first answer', () => {
		saved(hubInfo({ platform: 'linux', apps: [app({ key: 'gif', name: 'aGoldenGif' })] }));
		prepareHub();
		expect(hub.hasList).toBe(true);
		expect(hub.status.platform).toBe('linux');
		expect(hub.find('gif')?.name).toBe('aGoldenGif');
	});

	test('what was saved is checked like a fresh answer', () => {
		saved({ platform: 'bsd', apps: [{ key: 'gif', installed: 'yes' }, { name: 'no key' }] });
		prepareHub();
		expect(hub.status.platform).toBe('');
		expect(hub.apps.map((entry) => [entry.key, entry.installed])).toEqual([['gif', true]]);
	});

	test.each([
		['nothing saved', null],
		['broken JSON', '{"apps": ['],
		['no apps in it', JSON.stringify({ platform: 'windows' })],
		['not an object', JSON.stringify(['gif'])]
	])('%s: still "Loading…"', (_, raw) => {
		if (raw !== null) localStorage.setItem('hub.last', raw);
		prepareHub();
		expect(hub.hasList).toBe(false);
		expect(hub.apps).toEqual([]);
	});

	test('a list already there is not replaced by the old one', () => {
		hub.receive(hubInfo({ apps: [app({ key: 'fresh' })] }));
		saved(hubInfo({ apps: [app({ key: 'old' })] }));
		prepareHub();
		expect(hub.apps.map((entry) => entry.key)).toEqual(['fresh']);
	});
});

describe('runHub', () => {
	test('asks for the status at once (not fresh)', async () => {
		stop = runHub();
		await vi.advanceTimersByTimeAsync(0);
		expect(host.argsOf('status')).toEqual([{ fresh: false }]);
		expect(hub.find('gif')).toBeDefined();
	});

	test.each([
		['never checked', 0, true],
		['checked 11 minutes ago', NOW - 11 * MINUTE, true],
		['checked 5 minutes ago', NOW - 5 * MINUTE, false]
	])('with update notifications on, %s: checks GitHub too = %s', async (_, checkedAt, fresh) => {
		status = { ...status, notify: true, checkedAt };
		stop = runHub();
		await vi.advanceTimersByTimeAsync(0);
		expect(host.argsOf('status')).toEqual(
			fresh ? [{ fresh: false }, { fresh: true }] : [{ fresh: false }]
		);
	});

	test('with update notifications off, never checks GitHub by itself', async () => {
		status = { ...status, notify: false, checkedAt: 0 };
		stop = runHub();
		await vi.advanceTimersByTimeAsync(0);
		expect(host.argsOf('status')).toEqual([{ fresh: false }]);
	});

	describe('after "Update all" restarted the hub', () => {
		test('says once what it did, without the restart sentence', async () => {
			localStorage.setItem(
				'hub.lastAll',
				JSON.stringify({
					at: NOW - 2 * MINUTE,
					text: 'Updated: A. aGoldenHub updates last and restarts now.'
				})
			);
			stop = runHub();
			expect(localStorage.getItem('hub.lastAll')).toBeNull();
			await vi.advanceTimersByTimeAsync(1499);
			expect(toastState.shown).toBe(false);
			await vi.advanceTimersByTimeAsync(1);
			expect(toastState.message).toBe(
				'Last Update all: Updated: A. (Settings → Show the update log)'
			);
		});

		test.each([
			['too old', { at: NOW - 21 * MINUTE, text: 'Updated: A.' }],
			['without a time', { text: 'Updated: A.' }],
			['without text', { at: NOW }]
		])('%s: nothing is said, and it is forgotten', async (_, saved) => {
			localStorage.setItem('hub.lastAll', JSON.stringify(saved));
			stop = runHub();
			await vi.advanceTimersByTimeAsync(2000);
			expect(toastState.shown).toBe(false);
			expect(localStorage.getItem('hub.lastAll')).toBeNull();
		});

		test('stopped before it shows: nothing is said', async () => {
			localStorage.setItem('hub.lastAll', JSON.stringify({ at: NOW, text: 'Updated: A.' }));
			runHub()();
			await vi.advanceTimersByTimeAsync(2000);
			expect(toastState.shown).toBe(false);
		});
	});

	test('every 12 s: the clock moves on, and open apps are checked while the hub is in view', async () => {
		vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
		const focused = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
		stop = runHub();
		await vi.advanceTimersByTimeAsync(12_000);
		expect(hub.now).toBe(NOW + 12_000);
		expect(host.argsOf('running')).toHaveLength(1);

		focused.mockReturnValue(false); // the desktop window is behind another one
		await vi.advanceTimersByTimeAsync(12_000);
		expect(hub.now).toBe(NOW + 24_000);
		expect(host.argsOf('running')).toHaveLength(1);
	});

	test('stopping it stops the regular checks', async () => {
		vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
		vi.spyOn(document, 'hasFocus').mockReturnValue(true);
		runHub()();
		await vi.advanceTimersByTimeAsync(36_000);
		expect(host.argsOf('running')).toEqual([]);
		expect(hub.now).not.toBe(NOW + 36_000);
	});
});
