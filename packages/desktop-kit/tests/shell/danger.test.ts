import fs from 'node:fs';
import path from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { DangerOptions, Extension } from '../../src/shell/danger.js';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
/** what happened, in order: the hook before the exit, the exit */
const M = vi.hoisted(() => ({
	steps: [] as string[],
	/** the questions asked (their detail text) */
	asked: [] as string[],
	/** the titles of the command windows started after the quit */
	windows: [] as string[],
	/** Linux (true) or Windows */
	lnx: true
}));
vi.mock('../../src/base/index.js', async (original) => {
	const base = await original<typeof import('../../src/base/index.js')>();
	return {
		...base,
		get LNX() {
			return M.lnx;
		}
	};
});
vi.mock('electron', async () => {
	const stub = (await import('../support/fixtures.js')).electronStub(root);
	return {
		...stub,
		app: {
			...stub.app,
			isPackaged: true,
			exit: () => {
				M.steps.push('exit');
			}
		},
		BrowserWindow: { getFocusedWindow: () => null, getAllWindows: () => [] },
		// the page asking (the danger zone doesn't look at it)
		webContents: { fromId: () => ({}) },
		// the native "are you sure?" answered Yes
		dialog: {
			showMessageBox: (options: { detail?: string }) => {
				M.asked.push(options.detail ?? '');
				return Promise.resolve({ response: 0, checkboxChecked: false });
			}
		}
	};
});
// this app's file, and nothing really removed
vi.mock('../../src/platform/index.js', () => ({
	self: {
		appimage: () => Promise.resolve('/apps/aGoldenX.AppImage'),
		portable: () => Promise.resolve('/apps/aGoldenX.exe')
	}
}));
vi.mock('../../src/shell/remove.js', async (original) => ({
	plain: (await original<typeof import('../../src/shell/remove.js')>()).plain,
	afterQuit: (title: string) => {
		M.windows.push(title);
	},
	afterQuitFiles: (title: string) => {
		M.windows.push(title);
	},
	cleanupNow: () => Promise.resolve(),
	cmdPathsOk: () => true,
	ownFolder: () => '',
	softFolder: () => '',
	unzipped: () => Promise.resolve(null)
}));

afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});
beforeEach(() => {
	M.steps = [];
	M.asked = [];
	M.windows = [];
	M.lnx = true;
	vi.resetModules();
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
});

/** a fresh danger zone wired with `options`: what trayOpt({ __x: 'danger', v }) answers */
async function wired(options: DangerOptions = {}): Promise<Extension> {
	const { wire } = await import('../../src/shell/danger.js');
	let danger: Extension = () => null;
	wire(
		{
			appName: () => 'aGoldenX',
			extend: (_key, fn) => {
				danger = fn;
			}
		},
		options
	);
	return danger;
}
/** what the danger zone answers the page */
async function ask(danger: Extension, v: string): Promise<unknown> {
	const { webContents } = await import('electron');
	const sender = webContents.fromId(1);
	if (!sender) throw new Error('no page');
	return danger(v, sender);
}

/** a real folder under the test's root */
const folder = (...parts: string[]): string => {
	const d = path.join(root, ...parts);
	fs.mkdirSync(d, { recursive: true });
	return d;
};

describe('before the exit', () => {
	test('Reset calls beforeExit, then exits', async () => {
		const danger = await wired({ beforeExit: () => M.steps.push('beforeExit') });
		expect(await ask(danger, 'reset')).toEqual({ ok: true });
		await vi.runAllTimersAsync();
		expect(M.steps).toEqual(['beforeExit', 'exit']);
	});

	test('a beforeExit that throws still lets the app exit', async () => {
		const danger = await wired({
			beforeExit: () => {
				throw new Error('nothing to close');
			}
		});
		await ask(danger, 'uninstall');
		await vi.runAllTimersAsync();
		expect(M.steps).toEqual(['exit']);
	});
});

describe('the app’s own folder', () => {
	/** with a home the one Uninstall takes the folder, so "Uninstall and delete its settings" isn't offered */
	const info = async (home: string): Promise<unknown> =>
		ask(await wired({ home: () => home }), 'info');
	const withHome = { can: { uninstallAll: false } };
	const withoutHome = { can: { uninstallAll: true } };

	test('a folder named aGolden… inside the shared aGolden folder is it', async () => {
		expect(await info(folder('aGolden', 'aGoldenX'))).toMatchObject(withHome);
	});

	test('the shared aGolden folder itself never is', async () => {
		expect(await info(folder('aGolden'))).toMatchObject(withoutHome);
	});

	test('a folder named aGolden… elsewhere isn’t', async () => {
		expect(await info(folder('elsewhere', 'aGoldenX'))).toMatchObject(withoutHome);
	});
});

describe('the command window that finishes after the quit', () => {
	test.each([
		['reset', 'Resetting aGoldenX...'],
		['uninstall', 'Removing aGoldenX...'],
		['uninstallAll', 'Removing aGoldenX...']
	])('Windows: %s says beforehand that a window titled "%s" opens', async (v, title) => {
		M.lnx = false;
		await ask(await wired(), v);
		expect(M.asked[0]).toContain(
			`A small black command window titled "${title}" will open for a few seconds after aGoldenX closes; that's normal.`
		);
		expect(M.windows).toEqual([title]);
	});
	test('Windows: Uninstall of an app with its own folder says it too', async () => {
		M.lnx = false;
		await ask(await wired({ home: () => folder('aGolden', 'aGoldenX') }), 'uninstall');
		expect(M.asked[0]).toContain('titled "Removing aGoldenX..."');
		expect(M.windows).toEqual(['Removing aGoldenX...']);
	});
	test.each(['reset', 'uninstall', 'uninstallAll'])(
		'Linux has no such window and says nothing of one (%s)',
		async (v) => {
			await ask(await wired(), v);
			expect(M.asked[0]).not.toContain('command window');
		}
	);
});
