import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
	changeSetting,
	closeApp,
	inView,
	loadStatus,
	locate,
	openApp,
	openFolder,
	openGitHub,
	pollRunning,
	setAdmin,
	setInstallDir,
	uninstall,
	explainWhatsNew
} from '#lib/components/hub/actions.js';
import { claudeKey } from '#lib/claude/key.svelte.js';
import type { HubInfo } from '#lib/contract/index.js';
import { checkScreen, hub, overlays, toastState } from '#lib/state/index.js';
import {
	app,
	deferred,
	type FakeHost,
	fakeDesktopHost,
	forgetClaudeKey,
	hubInfo
} from '../../fixtures.js';

let host: FakeHost;
/** what the host answers to `status` */
let status: HubInfo;

/** the list on screen, and the same list as the host's `status` answer */
function showing(info: HubInfo): void {
	status = info;
	hub.receive(structuredClone(info));
	hub.error = null;
}

beforeEach(() => {
	localStorage.clear();
	toastState.close();
	checkScreen.hide();
	status = hubInfo({ platform: 'windows' });
	host = fakeDesktopHost({ status: () => status });
	showing(status);
	for (const record of [hub.starting, hub.pressed, hub.progress, hub.whatsNew, hub.adminSwitch])
		for (const key of Object.keys(record)) Reflect.deleteProperty(record, key);
	overlays.adminQuestion = null;
	forgetClaudeKey();
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	delete window.HUBW;
});

describe('loadStatus', () => {
	test('asks for the status (fresh only when asked) and shows the answer', async () => {
		status = hubInfo({ platform: 'linux', apps: [app({ key: 'gif' })] });
		await loadStatus();
		await loadStatus({ askGitHub: true });
		expect(host.argsOf('status')).toEqual([{ fresh: false }, { fresh: true }]);
		expect(hub.status.platform).toBe('linux');
		expect(hub.find('gif')).toBeDefined();
		expect(hub.error).toBeNull();
	});

	test('keeps the parsed answer for the next start, without what the page does not know', async () => {
		host.handlers.status = () => ({ platform: 'windows', apps: [{ key: 'gif', secret: 1 }], x: 2 });
		await loadStatus();
		const saved: unknown = JSON.parse(localStorage.getItem('hub.last') ?? 'null');
		expect(saved).toMatchObject({ platform: 'windows', apps: [{ key: 'gif' }] });
		expect(saved).not.toHaveProperty('x');
		expect(saved).not.toHaveProperty('apps.0.secret');
	});

	const notAStatus = async (answer: unknown): Promise<void> => {
		showing(hubInfo({ platform: 'windows', apps: [app({ key: 'gif' })] }));
		host.handlers.status = () => answer;
		await loadStatus();
		expect(hub.error).toBe("The app's answer couldn't be read.");
		expect(hub.find('gif')).toBeDefined();
		expect(localStorage.getItem('hub.last')).toBeNull();
	};

	test.each([['a string'], [42], [[{ key: 'gif' }]]])(
		'an answer that is not a status (%j) shows an error and keeps the list',
		notAStatus
	);

	// BUG: bridge.ts `call` turns a desktop answer of null / undefined into {} ("no answer becomes {}"), and
	// parseHubInfo({}) is a valid, empty status. So an empty `status` answer wipes the app list, shows no error, and
	// overwrites the saved `hub.last` with an empty list. Expected: treated like any other unreadable answer.
	test.fails.each([[null], [undefined]])(
		'an empty answer (%j) shows an error and keeps the list',
		notAStatus
	);

	test('a failed call shows its reason; the next good answer clears it', async () => {
		host.handlers.status = () => {
			throw new Error('main process gone');
		};
		await loadStatus();
		expect(hub.error).toBe('main process gone');
		host.handlers.status = () => status;
		await loadStatus();
		expect(hub.error).toBeNull();
	});

	test('an answer with an error field fails the same way', async () => {
		host.handlers.status = () => ({ error: 'Not found' });
		await loadStatus();
		expect(hub.error).toBe('Not found');
	});
});

describe('pollRunning', () => {
	test('asks nothing while there are no apps', async () => {
		await pollRunning();
		expect(host.names()).toEqual([]);
	});

	test('marks the running apps, and only them', async () => {
		showing(
			hubInfo({ apps: [app({ key: 'a' }), app({ key: 'b', running: true }), app({ key: 'c' })] })
		);
		host.handlers.running = () => ({ keys: ['a', 'c', 'not-listed'] });
		await pollRunning();
		expect(hub.apps.map((entry) => [entry.key, entry.running])).toEqual([
			['a', true],
			['b', false],
			['c', true]
		]);
	});

	test('a failed check changes nothing', async () => {
		showing(hubInfo({ apps: [app({ key: 'a', running: true })] }));
		host.handlers.running = () => {
			throw new Error('no');
		};
		await pollRunning();
		expect(hub.find('a')?.running).toBe(true);
	});

	test('keys that are not strings are ignored', async () => {
		showing(hubInfo({ apps: [app({ key: 'a' })] }));
		host.handlers.running = () => ({ keys: [1, null, 'a'] });
		await pollRunning();
		expect(hub.find('a')?.running).toBe(true);
	});

	test('asked again while one is on its way: one more check after it, not two at once', async () => {
		showing(hubInfo({ apps: [app({ key: 'a' })] }));
		const first = deferred();
		host.handlers.running = () => first.promise;
		const pending = pollRunning();
		void pollRunning();
		void pollRunning();
		expect(host.argsOf('running')).toHaveLength(1);
		host.handlers.running = () => ({ keys: ['a'] });
		first.resolve({ keys: [] });
		await pending;
		await vi.waitFor(() => {
			expect(hub.find('a')?.running).toBe(true);
		});
		expect(host.argsOf('running')).toHaveLength(2);
	});
});

describe('inView', () => {
	test('the phone: whenever the page is visible; the desktop: only with the focus too', () => {
		vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
		const focus = vi.spyOn(document, 'hasFocus').mockReturnValue(false);
		showing(hubInfo({ platform: 'android' }));
		expect(inView()).toBe(true);
		showing(hubInfo({ platform: 'windows' }));
		expect(inView()).toBe(false);
		focus.mockReturnValue(true);
		expect(inView()).toBe(true);
		vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
		expect(inView()).toBe(false);
		vi.restoreAllMocks();
	});
});

describe('openApp', () => {
	const gif = (over = {}) => app({ key: 'gif', name: 'aGoldenGif', last: 5, ...over });

	test('an unknown app asks nothing', async () => {
		await openApp('nope');
		expect(host.names()).toEqual([]);
	});

	test('the phone: opened at once, with what the app said', async () => {
		showing(hubInfo({ platform: 'android', apps: [gif()] }));
		host.handlers.open = () => ({ note: 'Opened' });
		await openApp('gif');
		expect(host.argsOf('open')).toEqual([{ key: 'gif' }]);
		expect(host.argsOf('running')).toEqual([]);
		expect(hub.starting.gif).toBeUndefined();
		expect(toastState.message).toBe('Opened');
	});

	test('while it starts: marked starting, moved up the tiles, and a second press asks nothing', async () => {
		vi.useFakeTimers({ now: 1_000_000 });
		showing(hubInfo({ platform: 'android', apps: [gif()] }));
		const answer = deferred();
		host.handlers.open = () => answer.promise;
		const pending = openApp('gif');
		expect(hub.starting.gif).toBe(true);
		expect(hub.find('gif')?.last).toBe(1_000_000);
		await openApp('gif');
		expect(host.argsOf('open')).toHaveLength(1);
		answer.resolve({});
		await pending;
		expect(hub.starting.gif).toBeUndefined();
	});

	test('No in Windows’ prompt: says so and puts its place back', async () => {
		showing(hubInfo({ platform: 'windows', apps: [gif()] }));
		host.handlers.open = () => ({ cancelled: true });
		await openApp('gif');
		expect(toastState.message).toBe("Cancelled in Windows' prompt: aGoldenGif wasn't opened.");
		expect(hub.find('gif')?.last).toBe(5);
		expect(hub.starting.gif).toBeUndefined();
	});

	test('a failed call says why and puts its place back', async () => {
		showing(hubInfo({ platform: 'windows', apps: [gif()] }));
		host.handlers.open = () => {
			throw new Error('file missing');
		};
		await openApp('gif');
		expect(toastState.message).toBe("aGoldenGif didn't start: file missing");
		expect(toastState.closable).toBe(true);
		expect(hub.find('gif')?.last).toBe(5);
		expect(hub.starting.gif).toBeUndefined();
	});

	test('already running (or brought to the front): "is open" at once, then the running check', async () => {
		showing(hubInfo({ platform: 'windows', apps: [gif({ running: true })] }));
		host.handlers.running = () => ({ keys: ['gif'] });
		await openApp('gif');
		expect(toastState.message).toBe('aGoldenGif is open');
		await vi.waitFor(() => {
			expect(host.argsOf('running')).toHaveLength(1);
		});
		host.handlers.open = () => ({ front: true, note: 'Brought to the front' });
		await openApp('gif');
		expect(toastState.message).toBe('Brought to the front');
	});

	test('the desktop: waits until its program runs, then says it is open', async () => {
		vi.useFakeTimers();
		showing(hubInfo({ platform: 'windows', apps: [gif()] }));
		let checks = 0;
		host.handlers.running = () => ({ keys: ++checks >= 3 ? ['gif'] : [] });
		const pending = openApp('gif');
		await vi.advanceTimersByTimeAsync(700 * 2);
		expect(hub.starting.gif).toBe(true);
		expect(hub.find('gif')?.running).toBe(false);
		await vi.advanceTimersByTimeAsync(700);
		await pending;
		expect(hub.find('gif')?.running).toBe(true);
		expect(hub.starting.gif).toBeUndefined();
		expect(toastState.message).toBe('aGoldenGif is open');
	});

	test('the desktop: nothing running 15 seconds later says so (with the app’s note when it gave one)', async () => {
		vi.useFakeTimers();
		showing(hubInfo({ platform: 'linux', apps: [gif()] }));
		host.handlers.running = () => ({ keys: [] });
		const pending = openApp('gif');
		await vi.advanceTimersByTimeAsync(14_000);
		expect(hub.starting.gif).toBe(true);
		await vi.advanceTimersByTimeAsync(1_500);
		await pending;
		expect(hub.starting.gif).toBeUndefined();
		expect(toastState.message).toBe(
			"aGoldenGif didn't start (nothing was running 15 seconds later)."
		);

		host.handlers.open = () => ({ note: 'needs a display' });
		const again = openApp('gif');
		await vi.advanceTimersByTimeAsync(15_500);
		await again;
		expect(toastState.message).toBe("aGoldenGif didn't start (needs a display).");
	});

	test('a failing running check while waiting is not the end', async () => {
		vi.useFakeTimers();
		showing(hubInfo({ platform: 'windows', apps: [gif()] }));
		let checks = 0;
		host.handlers.running = () => {
			if (++checks === 1) throw new Error('busy');
			return { keys: ['gif'] };
		};
		const pending = openApp('gif');
		await vi.advanceTimersByTimeAsync(1400);
		await pending;
		expect(toastState.message).toBe('aGoldenGif is open');
	});
});

describe('uninstall', () => {
	test('the button is held while it runs; then its note shows, the progress goes and the list reloads', async () => {
		showing(hubInfo({ apps: [app({ key: 'gif' })] }));
		const answer = deferred();
		host.handlers.uninstall = () => answer.promise;
		const pending = uninstall('gif');
		expect(hub.pressed['gif:uninstall']).toEqual({});
		hub.progress.gif = { pct: 80, text: 'Removing' };
		answer.resolve({ note: 'aGoldenGif is uninstalled.' });
		await pending;
		expect(hub.pressed['gif:uninstall']).toBeUndefined();
		expect(hub.progress.gif).toBeUndefined();
		expect(toastState.message).toBe('aGoldenGif is uninstalled.');
		expect(host.names()).toEqual(['uninstall', 'status']);
		expect(host.argsOf('uninstall')).toEqual([{ key: 'gif' }]);
	});

	test('a failure shows why and lets the button go, without reloading', async () => {
		host.handlers.uninstall = () => {
			throw new Error('in use');
		};
		await uninstall('gif');
		expect(toastState.message).toBe('in use');
		expect(hub.pressed['gif:uninstall']).toBeUndefined();
		expect(host.names()).toEqual(['uninstall']);
	});
});

describe('closeApp', () => {
	test.each([
		['stop', 'Stopping…'],
		['forceClose', 'Closing…']
	] as const)('%s: "%s" on the held button, then Open is back', async (action, label) => {
		showing(hubInfo({ apps: [app({ key: 'gif', running: true })] }));
		const answer = deferred();
		host.handlers[action] = () => answer.promise;
		host.handlers.running = () => ({ keys: [] });
		const pending = closeApp('gif', action);
		expect(hub.pressed[`gif:${action}`]).toEqual({ label });
		answer.resolve({});
		await pending;
		expect(hub.pressed[`gif:${action}`]).toBeUndefined();
		expect(hub.find('gif')?.running).toBe(false);
		expect(host.names()).toEqual([action, 'running']);
	});

	test('still running after a stop: the check puts Stop back', async () => {
		showing(hubInfo({ apps: [app({ key: 'gif', running: true })] }));
		host.handlers.stop = () => ({ note: 'It asks to save first' });
		host.handlers.running = () => ({ keys: ['gif'] });
		await closeApp('gif', 'stop');
		expect(toastState.message).toBe('It asks to save first');
		expect(hub.find('gif')?.running).toBe(true);
	});

	test('cancelled: still running', async () => {
		showing(hubInfo({ apps: [app({ key: 'gif', running: true })] }));
		const runningChecked = deferred();
		host.handlers.forceClose = () => ({ cancelled: true });
		host.handlers.running = () => runningChecked.promise;
		const pending = closeApp('gif', 'forceClose');
		await vi.waitFor(() => {
			expect(host.argsOf('running')).toHaveLength(1);
		});
		expect(hub.find('gif')?.running).toBe(true);
		runningChecked.resolve({ keys: ['gif'] });
		await pending;
	});

	test('a failure shows why', async () => {
		showing(hubInfo({ apps: [app({ key: 'gif', running: true })] }));
		host.handlers.stop = () => {
			throw new Error('Access denied');
		};
		await closeApp('gif', 'stop');
		expect(toastState.message).toBe('Access denied');
		expect(hub.pressed['gif:stop']).toBeUndefined();
		expect(hub.find('gif')?.running).toBe(true);
	});
});

describe('folders, GitHub, locate, install folder', () => {
	test.each([
		['folder', 'install'],
		['files', 'files']
	] as const)('openFolder %s asks for the %s folder and shows its note', async (which, kind) => {
		host.handlers.folder = () => ({ note: 'Not there any more' });
		await openFolder('gif', which);
		expect(host.argsOf('folder')).toEqual([{ key: 'gif', kind }]);
		expect(toastState.message).toBe('Not there any more');
	});

	test('openFolder failing shows why', async () => {
		host.handlers.folder = () => {
			throw new Error('No folder');
		};
		await openFolder('gif', 'files');
		expect(toastState.message).toBe('No folder');
	});

	test('openGitHub opens the app’s repo; an unknown app opens nothing', async () => {
		showing(
			hubInfo({
				apps: [
					app({ key: 'gif', repo: 'agoldengif-public' }),
					app({ key: 'hub', repo: 'viilima/agoldenhub-public' })
				]
			})
		);
		await openGitHub('gif');
		await openGitHub('hub');
		await openGitHub('nope');
		expect(host.argsOf('link')).toEqual([
			{ url: 'https://github.com/SirGoldenTaco/agoldengif-public' },
			{ url: 'https://github.com/viilima/agoldenhub-public' }
		]);
	});

	test('locate asks for the file, then reloads the list', async () => {
		await locate('gif');
		expect(host.names()).toEqual(['locate', 'status']);
		expect(host.argsOf('locate')).toEqual([{ key: 'gif' }]);
	});

	test.each(['pick', 'default'] as const)(
		'setInstallDir %s saves it, then reloads the list',
		async (choice) => {
			await setInstallDir(choice);
			expect(host.names()).toEqual(['settings', 'status']);
			expect(host.argsOf('settings')).toEqual([{ installDir: choice }]);
		}
	);
});

describe('changeSetting', () => {
	test('shows the new value at once, says what it means, then reloads', async () => {
		const answer = deferred();
		host.handlers.settings = () => answer.promise;
		const pending = changeSetting('notify', true);
		expect(hub.status.notify).toBe(true);
		status = { ...status, notify: true };
		answer.resolve({});
		await pending;
		expect(host.argsOf('settings')).toEqual([{ notify: true }]);
		expect(toastState.message).toBe("You'll get a notification when an app has an update.");
		await vi.waitFor(() => {
			expect(host.argsOf('status')).toHaveLength(1);
		});
	});

	test('turning one off says so', async () => {
		showing(hubInfo({ platform: 'android', root: true }));
		await changeSetting('root', false);
		expect(toastState.message).toBe('Root installs are off.');
	});

	test('a switch without words says nothing', async () => {
		await changeSetting('startup', true);
		expect(toastState.shown).toBe(false);
	});

	test('one that did not take goes back, and says why', async () => {
		host.handlers.settings = () => {
			throw new Error('Not allowed');
		};
		await changeSetting('menu', true);
		expect(hub.status.menu).toBe(false);
		expect(toastState.message).toBe('Not allowed');
	});
});

describe('setAdmin', () => {
	const tool = () => app({ key: 'net', name: 'aGoldenNet', adminCan: ['open ports'] });

	test('turning it on asks first; "Turn it on" saves it', async () => {
		showing(hubInfo({ apps: [tool()] }));
		host.handlers.settings = () => ({ admin: true });
		const pending = setAdmin('net', true);
		await vi.waitFor(() => {
			expect(overlays.adminQuestion).not.toBeNull();
		});
		expect(overlays.adminQuestion).toMatchObject({ name: 'aGoldenNet', can: ['open ports'] });
		expect(hub.adminSwitch.net).toBe(false); // off while asked
		expect(host.argsOf('settings')).toEqual([]);
		overlays.adminQuestion?.respond(true);
		await pending;
		expect(host.argsOf('settings')).toEqual([{ admin: { key: 'net', on: true } }]);
		expect(hub.find('net')?.admin).toBe(true);
		expect(hub.adminSwitch.net).toBeUndefined();
		expect(toastState.message).toBe(
			'It opens as administrator from here now (Windows asks each time).'
		);
	});

	test('Cancel saves nothing and the switch goes back', async () => {
		showing(hubInfo({ apps: [tool()] }));
		const pending = setAdmin('net', true);
		await vi.waitFor(() => {
			expect(overlays.adminQuestion).not.toBeNull();
		});
		overlays.adminQuestion?.respond(false);
		await pending;
		expect(host.argsOf('settings')).toEqual([]);
		expect(hub.find('net')?.admin).toBe(false);
		expect(hub.adminSwitch.net).toBeUndefined();
	});

	test('turning it off needs no question', async () => {
		showing(hubInfo({ apps: [{ ...tool(), admin: true }] }));
		host.handlers.settings = () => ({ admin: false });
		await setAdmin('net', false);
		expect(overlays.adminQuestion).toBeNull();
		expect(hub.find('net')?.admin).toBe(false);
		expect(toastState.message).toBe('It opens normally again.');
	});

	test('what the app says is set wins over what was asked', async () => {
		showing(hubInfo({ apps: [{ ...tool(), admin: true }] }));
		host.handlers.settings = () => ({}); // nothing about admin: it isn't on
		await setAdmin('net', false);
		expect(hub.find('net')?.admin).toBe(false);
	});

	test('a failure shows why and leaves the setting as it was', async () => {
		showing(hubInfo({ apps: [{ ...tool(), admin: true }] }));
		host.handlers.settings = () => {
			throw new Error('Registry locked');
		};
		await setAdmin('net', false);
		expect(toastState.message).toBe('Registry locked');
		expect(hub.find('net')?.admin).toBe(true);
		expect(hub.adminSwitch.net).toBeUndefined();
	});

	test('an unknown app does nothing', async () => {
		await setAdmin('nope', true);
		expect(overlays.adminQuestion).toBeNull();
		expect(host.calls).toEqual([]);
	});
});

describe("explainWhatsNew (✨ What's new)", () => {
	const gif = () =>
		app({ key: 'gif', name: 'aGoldenGif', repo: 'agoldengif', version: 'v1.2.0', latest: '1.3' });
	/** the desktop app holds a key and answers `claude` with this text (status 200) */
	const claudeAnswers = (text: string) => {
		claudeKey.has = true;
		const claude = vi.fn(() => ({
			status: 200,
			answer: { content: [{ type: 'text', text }] }
		}));
		host.handlers.claude = claude;
		return claude;
	};

	beforeEach(() => {
		showing(hubInfo({ apps: [gif()] }));
	});

	test('without a Claude key: says where to add one, and asks nothing', async () => {
		await explainWhatsNew('gif');
		expect(hub.whatsNew.gif).toEqual({ kind: 'nokey', atEnd: true });
		expect(host.calls).toEqual([]);
	});

	test('asks the app for the changes between the two versions, then Claude for the summary', async () => {
		host.handlers.changes = () => ({ commits: ['Faster start', 'Fix crash'] });
		claudeAnswers('- **Faster** start\n- No more crash');
		await explainWhatsNew('gif');
		expect(host.argsOf('changes')).toEqual([{ repo: 'agoldengif', from: '1.2', to: '1.3' }]);
		expect(JSON.stringify(host.argsOf('claude')[0])).toEqual(
			expect.stringContaining('Faster start\\n---\\nFix crash')
		);
		expect(hub.whatsNew.gif).toEqual({
			kind: 'answer',
			version: '1.3',
			atEnd: true,
			blocks: [
				{
					kind: 'ul',
					items: [
						[
							{ bold: true, text: 'Faster' },
							{ bold: false, text: ' start' }
						],
						[{ bold: false, text: 'No more crash' }]
					]
				}
			]
		});
	});

	test('shows "reading" while it waits', async () => {
		claudeKey.has = true;
		const changes = deferred();
		host.handlers.changes = () => changes.promise;
		const pending = explainWhatsNew('gif');
		expect(hub.whatsNew.gif).toEqual({ kind: 'reading', atEnd: true });
		changes.resolve({ commits: [] });
		await pending;
	});

	test('no changes listed: says so, without asking Claude', async () => {
		const claude = claudeAnswers('');
		host.handlers.changes = () => ({ commits: [] });
		await explainWhatsNew('gif');
		expect(hub.whatsNew.gif?.kind).toBe('none');
		expect(claude).not.toHaveBeenCalled();
	});

	test('a failure (app or Claude) shows its reason in the card', async () => {
		claudeKey.has = true;
		host.handlers.changes = () => {
			throw new Error('GitHub limit reached');
		};
		await explainWhatsNew('gif');
		expect(hub.whatsNew.gif).toEqual({
			kind: 'error',
			message: 'GitHub limit reached',
			atEnd: true
		});
		host.handlers.changes = () => ({ commits: ['x'] });
		host.handlers.claude = () => ({ status: 401, answer: {} });
		await explainWhatsNew('gif');
		expect(hub.whatsNew.gif).toMatchObject({
			kind: 'error',
			message: "That Claude API key isn't accepted. Check it in Settings → Claude."
		});
	});

	test('one already moved into its place stays there', async () => {
		hub.whatsNew.gif = { kind: 'none', atEnd: false };
		await explainWhatsNew('gif');
		expect(hub.whatsNew.gif).toEqual({ kind: 'nokey', atEnd: false });
	});

	test('an unknown app shows nothing', async () => {
		await explainWhatsNew('nope');
		expect(hub.whatsNew.nope).toBeUndefined();
	});
});
